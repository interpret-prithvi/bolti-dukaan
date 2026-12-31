# Bolti Dukaan 🛒

Voice-powered inventory manager for small kirana shops. Speak a command, the system transcribes it via Gnani STT, parses the intent, and updates stock in real time — with a full ledger of every transaction.

---

## Architecture

```
Browser (React + Vite : 5173)
        │
        │  GET  /api/inventory
        │  GET  /api/transactions
        │  POST /api/voice-command   ← FormData: audio_file | text
        │  POST /api/transcribe      ← FormData: audio_file (no DB write)
        ▼
Express server (Node.js : 5001)
        │
        ├── services/gnani.js   →  Gnani vachana.ai STT  (prisma-v3.0)
        ├── services/parser.js  →  extract { action, product, quantity }
        └── db.js               →  better-sqlite3  (inventory.db)
```

**Stack:** Node 20 · Express 5 · better-sqlite3 · React 18 · Vite · custom CSS (no UI lib)

> **macOS note:** port 5000 is reserved by AirPlay Receiver. The server defaults to **5001**.  
> To reclaim 5000: System Settings → General → AirDrop & Handoff → AirPlay Receiver → Off.

---

## Setup

### Prerequisites
- Node.js ≥ 18
- A Gnani API key from [vachana.ai](https://vachana.ai) (or leave blank for mock mode)

### 1 — Server

```bash
cd server
cp .env.example .env     # then edit .env
npm install
npm start                # http://localhost:5001
```

`.env` values:

```env
PORT=5001
GNANI_API_KEY=your_key_here   # leave blank → MOCK_GNANI kicks in
MOCK_GNANI=false              # true = always return a fixed transcript
```

### 2 — Client

```bash
cd client
npm install
npm run dev              # http://localhost:5173
```

Open **http://localhost:5173**.

---

## API endpoints

| Method | Route | Body | Returns |
|--------|-------|------|---------|
| `GET`  | `/api/inventory` | — | `[{ id, name, stock, unit }]` |
| `GET`  | `/api/transactions` | — | last 50 `[{ id, action, quantity, transcript, created_at, product, unit }]` |
| `POST` | `/api/voice-command` | `audio_file` (multipart) **or** `text` (form field) | `{ success, transcript, command, message, inventory, history, sttMeta }` |
| `POST` | `/api/transcribe` | `audio_file` (multipart) | `{ success, transcript, model, detected_language_code, … }` |

### Quick curl test

```bash
# inventory
curl http://localhost:5001/api/inventory

# text command
curl -X POST http://localhost:5001/api/voice-command \
  -F "text=Sold 5 packets of rice"

# audio (live STT)
curl -X POST http://localhost:5001/api/transcribe \
  -F "audio_file=@clip.wav"

# transaction log
curl http://localhost:5001/api/transactions
```

---

## Switching mock → live STT

1. Add your key to `server/.env`:
   ```env
   GNANI_API_KEY=vach_...
   MOCK_GNANI=false
   ```
2. Restart the server.  
3. The model pill in the top bar switches from **🧪 mock** → **🟢 prisma-v3.0**.

---

## 60-second hackathon demo flow

1. `cd server && npm start` — confirm `Bolti Dukaan server ▶ http://localhost:5001`
2. `cd client && npm run dev` — open `http://localhost:5173`
3. Click **"Sold 5 packets of rice"** quick-demo button — watch rice row flash and stock drop.
4. Click **"Restock 10 kg sugar"** — green pill appears, sugar stock rises.
5. Switch to **History** tab — ledger shows both transactions with SALE / RESTOCK pills.
6. Click **Record**, say *"Check milk stock"*, click **Stop** — live STT round-trip, browser speaks the reply.
7. Toggle **🔇** to mute, run another command — silent mode works.

---

## Run & push

```bash
# run server
cd server && npm start

# run client (separate terminal)
cd client && npm run dev

# push to main
git add -A
git commit -m "feat: hackathon UI overhaul + live Gnani STT"
git push origin main
```
