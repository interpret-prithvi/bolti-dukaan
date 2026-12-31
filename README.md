# Bolti Dukaan 🛒

> **"बोलो, दुकान सुनेगी।"** — Speak, the shop will listen.

Voice-first inventory ledger for kirana and counter merchants. One spoken command transcribes, parses intent, mutates stock, writes a transaction record, and reads the confirmation back — in under 500 ms on a local network.

---

## Table of Contents

1. [Product Pitch & Target Users](#1-product-pitch--target-users)
2. [System Architecture & Trust Boundaries](#2-system-architecture--trust-boundaries)
3. [Request Lifecycle & Concurrency Model](#3-request-lifecycle--concurrency-model)
4. [Database Schema & Ledger Guarantees](#4-database-schema--ledger-guarantees)
5. [Failure Modes, Fallbacks & Scaling Path](#5-failure-modes-fallbacks--scaling-path)
6. [Local Setup, API Reference & Demo Flow](#6-local-setup-api-reference--demo-flow)

---

## 1. Product Pitch & Target Users

### The problem

A kirana shopkeeper processes 200–400 transactions a day. During peak hours — morning chai rush, evening grocery run — logging stock manually in a register or tapping through a POS screen is friction they cannot afford. Errors accumulate. Stock counts drift. A shopkeeper discovers they ran out of sugar only when the customer is already waiting.

Existing solutions fall into two camps:

- **Paper ledgers** — zero friction to start, but no real-time stock visibility and no audit trail queryable after the fact.
- **POS software** — accurate, but require a free hand, eyes on screen, and training. Counter merchants with one person running the shop cannot spare either.

### Why voice-first

Voice commands are the natural input mode at a shop counter. The operator's hands are on goods, not a keyboard. Speaking "बेचा पाँच पैकेट चावल" or "Sold five rice" takes the same two seconds whether the shop is empty or packed. The system handles the write; the shopkeeper handles the customer.

### Target operators

| Operator type | Store size | Pain point addressed |
|---------------|------------|----------------------|
| Kirana / general store | 1–3 staff | Real-time stock count without leaving the counter |
| Medical counter | 1 staff | Fast sale logging during prescription rush |
| Stationery / FMCG outlet | 2–5 staff | Shift-end reconciliation from voice transcript log |
| Wholesale counter | 1–2 staff | Restock confirmation without manual entry |

### Why this beats manual/POS entry at peak hours

- **Zero context switch** — no screen tap, no menu navigation. One utterance = one committed record.
- **Bilingual by design** — Gnani `prisma-v3.0` detects `hi-IN`, `en-IN`, and mixed Hinglish natively. The fallback parser also covers common Hindi quantity words.
- **Audible confirmation** — browser `speechSynthesis` reads the result back so the operator never has to look at the screen.
- **Instant low-stock alert** — any product at ≤ 10 units gets a visual Low badge and a colour-coded progress bar. No dashboard tour required.

---

## 2. System Architecture & Trust Boundaries

```
┌─────────────────────────────────────────────────────────┐
│  Browser  (React 18 + Vite  :5173)                       │
│                                                          │
│  MediaRecorder ──► FormData (audio/webm)                 │
│  speechSynthesis ◄─ confirmation message                 │
│                                                          │
│  api.js  ──────────────────────────────────────────────► │
│    GET  /api/inventory                                   │
│    GET  /api/transactions                                │
│    POST /api/voice-command   body: audio_file | text     │
│    POST /api/transcribe      body: audio_file            │
└───────────────────────┬─────────────────────────────────┘
                        │  HTTP  (localhost, CORS-open in dev)
                        ▼
┌─────────────────────────────────────────────────────────┐
│  Express 5  (Node 20  :5001)                             │
│                                                          │
│  multer ──► uploads/  (temp files, deleted in finally)   │
│                                                          │
│  services/gnani.js                                       │
│    POST https://api.vachana.ai/stt/v3                    │
│    Header: X-API-Key-ID: $GNANI_API_KEY   ◄── secret     │
│    Model:  prisma-v3.0                                   │
│    Lang:   indic-auto (auto-detects hi-IN / en-IN)       │
│                                                          │
│  services/parser.js                                      │
│    → { action, product, quantity }  (deterministic)      │
│                                                          │
│  db.js  ──► better-sqlite3  (inventory.db)               │
│    products · transactions                               │
└─────────────────────────────────────────────────────────┘
                        │
                        ▼
            Gnani vachana.ai  (external)
            api.vachana.ai/stt/v3
            Model: prisma-v3.0
```

### Trust boundary

`GNANI_API_KEY` lives exclusively in `server/.env` and is read by the Express process at startup. It is passed as the `X-API-Key-ID` request header directly from the server to Gnani's API — the browser client never sees it, never receives it in any response payload, and is not exposed through any route. The client sends audio blobs to the Express server; the server exchanges them for transcripts using its own credential.

**Stack versions**

| Layer | Package | Version |
|-------|---------|---------|
| Runtime | Node.js | ≥ 18 (uses `await` at top level — ES2022 modules) |
| API server | Express | 5.x (`app.listen` returns a Promise; `await`ed at startup) |
| Multipart | multer | 2.x |
| Database | better-sqlite3 | 13.x (synchronous, single-writer) |
| Frontend | React | 18 |
| Build | Vite | 8.x |
| STT | Gnani prisma-v3.0 | via vachana.ai REST |

---

## 3. Request Lifecycle & Concurrency Model

### POST /api/voice-command

This is the core write path. Every step is sequential within a single async handler.

```
Client
  │
  ├─ FormData({ audio_file: Blob })   ← from MediaRecorder
  │   OR  FormData({ text: string })  ← from text input / sample buttons
  │
  ▼
multer.single('audio_file')
  │  Writes multipart body to uploads/<uuid> (temp file on disk)
  │  req.file.path = temp path   |   req.body.text = text fallback
  │
  ▼
Transcript resolution
  │  if req.body.text exists → use directly, skip STT
  │  else → transcribeAudio(tempPath, originalName)
  │            POST https://api.vachana.ai/stt/v3
  │            multipart: audio_file + model + language_code
  │            returns { transcript, model, processing_time,
  │                      end_to_end_latency, detected_language_code }
  │
  ▼
parseCommand(transcript)                     ← services/parser.js
  │  Regex over lowercased text
  │  action  → sale | restock | check | null
  │  product → rice | sugar | milk | oil | null
  │  quantity → digit match, or number-word map, default 1
  │
  ▼
Validation gate
  │  !action || !product  → 200 { success: false, message }  (no DB write)
  │  product not in DB    → 404 { error }                    (no DB write)
  │
  ▼
SQLite mutation  (synchronous — better-sqlite3 blocks the event loop briefly)
  │
  │  sale:    nextStock = Math.max(0, item.stock - qty)   ← floor at 0
  │           UPDATE products SET stock = nextStock
  │           INSERT INTO transactions (sale, qty, transcript)
  │
  │  restock: nextStock = item.stock + qty
  │           UPDATE products SET stock = nextStock
  │           INSERT INTO transactions (restock, qty, transcript)
  │
  │  check:   read-only, no mutation
  │
  ▼
Response assembly
  │  SELECT * FROM products ORDER BY name          ← fresh inventory snapshot
  │  SELECT last 50 transactions JOIN products     ← history for UI ledger
  │
  ▼
finally block
  │  safeUnlink(tempPath)   ← always runs, even on STT error
  │  Swallows ENOENT — safe to call if multer never wrote a file
  │
  ▼
{ success, transcript, command, message, inventory, history, sttMeta }
```

### POST /api/transcribe

Identical multipart ingestion and cleanup, but stops after STT — no parser, no DB writes. Used for debugging audio quality or integrating a custom parser downstream.

```
multer → transcribeAudio → res.json(sttMeta) → finally safeUnlink
```

### Concurrency model

better-sqlite3 is **synchronous**. All reads and writes block the Node.js event loop for the duration of the SQLite call — typically < 1 ms for these table sizes. This is an intentional tradeoff: synchronous SQLite gives you serialised writes for free with no connection pool, no race conditions on `stock`, and no need for explicit transactions for single-row updates at this scale.

The STT call to Gnani is `async/await` and does not block other requests. Under concurrent load the main bottleneck is the STT round-trip (~300–500 ms), not the database.

---

## 4. Database Schema & Ledger Guarantees

### Schema (db.js — created on first run)

```sql
CREATE TABLE IF NOT EXISTS products (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  name    TEXT    UNIQUE NOT NULL,
  stock   INTEGER NOT NULL DEFAULT 0,
  unit    TEXT    NOT NULL DEFAULT 'packets'
);

CREATE TABLE IF NOT EXISTS transactions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  action     TEXT    NOT NULL,          -- 'sale' | 'restock' | 'check'
  quantity   INTEGER NOT NULL,
  transcript TEXT,                      -- raw STT output stored verbatim
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id)
);
```

### Seed data (inserted once on cold start)

| name | stock | unit |
|------|-------|------|
| rice | 50 | packets |
| sugar | 30 | kg |
| milk | 20 | packets |
| oil | 15 | bottles |

### Ledger guarantees

**Non-negative stock clamping.** Sale mutations use `Math.max(0, item.stock - quantity)` before writing. Stock can never go below zero regardless of the quantity spoken. The transaction record stores the spoken quantity, not the clamped delta — giving an accurate audit trail even when a command would have over-sold.

**Append-only transactions.** No transaction row is ever updated or deleted. Every voice command that reaches a DB write produces exactly one `transactions` row. The full command history is recoverable by replaying the transcript column.

**Express owns all DB writes.** The client never issues SQL. It sends audio or text to the API and receives a fully assembled response. This keeps the write path auditable in one file (`server/index.js`) and makes it straightforward to add auth middleware or rate limiting in front of mutations without touching the frontend.

**Low-stock threshold.** Products with `stock ≤ 10` are flagged with a Low badge and a red progress bar in the inventory table. The threshold is a UI constant in `InventoryTable.jsx` (`const LOW = 10`) — easily promoted to a server-side config or per-product field.

**Why not transactions/BEGIN?** Each sale or restock is a two-statement sequence (UPDATE + INSERT). better-sqlite3 runs these synchronously on the same connection, so there is no window for a concurrent writer to interleave. For multi-tenant or multi-process deployments, wrapping them in `db.transaction()` would be the first schema change.

---

## 5. Failure Modes, Fallbacks & Scaling Path

### STT error handling

| Gnani HTTP status | Meaning | Server behaviour |
|-------------------|---------|-----------------|
| `400` | Malformed audio or missing field | Re-thrown as 500 with Gnani's error body forwarded |
| `401` / `403` | Invalid or missing `GNANI_API_KEY` | Re-thrown as 500 — check `.env` |
| `429` | Rate limited | Re-thrown as 500 — back off and retry |
| `5xx` | Gnani infrastructure | Re-thrown as 500 — transient, retry |

In all error cases the `finally` block still runs and the temp file is deleted. The client receives `{ error: "<gnani message>" }` and renders it in the red receipt card.

### MOCK_GNANI deterministic fallback

When `MOCK_GNANI=true` or `GNANI_API_KEY` is unset, `transcribeAudio` returns:

```json
{
  "success": true,
  "transcript": "I sold five packets of rice",
  "model": "prisma-v3.0-mock",
  "detected_language_code": "en-IN"
}
```

The model name contains `"mock"`, which the `ResultCard` component detects to render the **🧪 mock** pill instead of **🟢 prisma-v3.0**. This lets the entire demo run without a Gnani key — real audio upload, real parser, real DB write, real ledger — only the STT step is stubbed.

### macOS port 5000 / AirPlay collision

macOS Ventura and later reserve port 5000 for the AirPlay Receiver (ControlCenter process). The server defaults to **5001** via `process.env.PORT || 5001`. To use 5000: **System Settings → General → AirDrop & Handoff → AirPlay Receiver → Off**.

### Express 5 / app.listen quirk

Express 5 changed `app.listen` to return a Promise rather than calling a callback. Without `await`, Node prints the startup log and then exits because nothing holds the event loop open. The server uses `await app.listen(port)` at the top level of an ES module — this is the correct pattern for Express 5.

### Scaling path

The current stack is intentionally minimal — a single SQLite file, browser TTS, one Express process. The migration path to production is incremental:

| Concern | Current | Production path |
|---------|---------|-----------------|
| Database | better-sqlite3 (single-file, single-process) | PostgreSQL with `pg` driver; wrap UPDATE+INSERT in `BEGIN/COMMIT`; add `stock >= 0` CHECK constraint |
| Multi-tenancy | None — one shop, one DB | Add `shop_id` FK to both tables; JWT middleware on mutation routes; per-shop SQLite files or Postgres schemas |
| STT key security | Server-side `.env` | Secret manager (AWS SSM / Doppler); key rotation without redeploy |
| TTS | Browser `speechSynthesis` (client-side, offline) | Gnani TTS API server-side; audio streamed back in response or via signed URL |
| Idempotency | None — duplicate POST creates duplicate transaction | Add `idempotency_key` column; client generates UUID per command; server deduplicates on conflict |
| Rate limiting | None | `express-rate-limit` on `/api/voice-command`; per-IP or per-shop-token bucket |
| Offline / PWA | Full network required | Service worker caches inventory snapshot; queues commands for sync when reconnected |
| Multi-language parser | English + partial Hindi word map | Replace regex parser with a lightweight intent classifier or extend Gnani's response with entity extraction |

---

## 6. Local Setup, API Reference & Demo Flow

### Prerequisites

- Node.js ≥ 18
- A Gnani API key from [vachana.ai](https://vachana.ai) — or run entirely in mock mode without one

### Server setup

```bash
cd server
cp .env.example .env    # edit values below
npm install
npm start               # → Bolti Dukaan server ▶  http://localhost:5001
```

`.env` reference:

| Variable | Default | Effect |
|----------|---------|--------|
| `PORT` | `5001` | Express listen port |
| `GNANI_API_KEY` | _(empty)_ | When empty, `MOCK_GNANI` activates automatically |
| `MOCK_GNANI` | `true` | `true` = skip Gnani API, return fixed transcript; `false` = live STT |

### Client setup

```bash
cd client
npm install
npm run dev             # → http://localhost:5173
```

### API reference

| Method | Route | Body | Response |
|--------|-------|------|----------|
| `GET` | `/api/inventory` | — | `[{ id, name, stock, unit }]` |
| `GET` | `/api/transactions` | — | last 50 `[{ id, action, quantity, transcript, created_at, product, unit }]` |
| `POST` | `/api/voice-command` | `audio_file` (multipart) **or** `text` (form field) | `{ success, transcript, command: { action, product, quantity }, message, inventory, history, sttMeta }` |
| `POST` | `/api/transcribe` | `audio_file` (multipart) | `{ success, transcript, model, detected_language_code, processing_time, end_to_end_latency }` |

### curl smoke tests

```bash
# 1. inventory snapshot
curl http://localhost:5001/api/inventory

# 2. text command (no audio needed)
curl -X POST http://localhost:5001/api/voice-command \
  -F "text=Sold 5 packets of rice"

# 3. live STT transcription
curl -X POST http://localhost:5001/api/transcribe \
  -F "audio_file=@clip.wav"

# 4. transaction ledger
curl http://localhost:5001/api/transactions
```

### Switching mock → live STT

1. Edit `server/.env`:
   ```env
   GNANI_API_KEY=vach_...
   MOCK_GNANI=false
   ```
2. Restart the server.
3. The model pill in the top bar changes from **🧪 mock** to **🟢 prisma-v3.0**. The STT latency badge (e.g. `· 280ms`) appears next to it on each command result.

### 60-second hackathon demo flow

| # | Action | What to show |
|---|--------|-------------|
| 1 | `cd server && npm start` | Terminal: `Bolti Dukaan server ▶ http://localhost:5001` |
| 2 | `cd client && npm run dev`, open `http://localhost:5173` | App loads, inventory table shows 4 products |
| 3 | Click **"Sold 5 packets of rice"** sample button | Rice row flashes amber → stock drops from 50 to 45; browser speaks confirmation |
| 4 | Click **"Restock 10 kg sugar"** | Sugar stock rises; RESTOCK green pill in receipt card |
| 5 | Switch to **History** tab | Ledger shows both transactions with SALE / RESTOCK pills and timestamps |
| 6 | Click **Record**, say *"Check milk stock"*, click **Stop** | Live STT round-trip; browser speaks *"You have 20 packets of milk left."* |
| 7 | Toggle **🔇** mute, run another command | Receipt card updates silently — TTS suppressed |
| 8 | *(with live key)* Record a Hindi command | Top bar pill shows **🟢 prisma-v3.0** + latency; `detected_language_code: hi-IN` in receipt |

---

## Repository layout

```
bolti-dukaan/
├── server/
│   ├── index.js              Express routes + multer + safeUnlink
│   ├── db.js                 SQLite schema, seed, exported db instance
│   ├── services/
│   │   ├── gnani.js          Gnani STT call + MOCK_GNANI fallback
│   │   └── parser.js         Regex intent extractor → { action, product, quantity }
│   ├── package.json          type: module, Express 5, better-sqlite3, multer
│   ├── .env.example          PORT / GNANI_API_KEY / MOCK_GNANI template
│   └── .env                  ← git-ignored, your local secrets
├── client/
│   ├── src/
│   │   ├── App.jsx           Layout, state, command dispatch
│   │   ├── App.css           Kirana POS theme (custom CSS, no UI lib)
│   │   ├── api.js            All fetch calls → localhost:5001
│   │   ├── hooks/
│   │   │   ├── useRecorder.js  MediaRecorder + elapsed timer
│   │   │   └── useSpeech.js    speechSynthesis + mute ref
│   │   └── components/
│   │       ├── CommandPanel.jsx      Mic + text input + sample buttons
│   │       ├── ResultCard.jsx        Receipt: transcript, chips, STT pill, replay
│   │       ├── InventoryTable.jsx    Progress bar, flash animation, Low badge
│   │       └── TransactionHistory.jsx  SALE/RESTOCK ledger, last 50 rows
│   └── index.html
├── .gitignore                excludes node_modules/, .env, inventory.db, uploads/
└── README.md
```
