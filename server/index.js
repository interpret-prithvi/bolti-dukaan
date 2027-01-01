import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fs from 'node:fs';
import db from './db.js';
import { transcribeWithWhisper } from './services/whisper.js';
import { parseWithLLM }          from './services/llmParser.js';
import { parseCommand }           from './services/parser.js';
import { speakWithOpenAI }        from './services/tts.js';

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ dest: 'uploads/' });

// ── helpers ───────────────────────────────────────────────────────────────────

function safeUnlink(path) {
  try { if (path && fs.existsSync(path)) fs.unlinkSync(path); } catch (_) {}
}

function getInventory() {
  return db.prepare('SELECT * FROM products ORDER BY name').all();
}

function getHistory() {
  return db.prepare(`
    SELECT t.id, t.action, t.quantity, t.transcript, t.created_at,
           p.name AS product, p.unit
    FROM transactions t
    JOIN products p ON p.id = t.product_id
    ORDER BY t.id DESC LIMIT 50
  `).all();
}

// LLM-first, regex fallback
async function resolveCommand(transcript, inventory) {
  if (process.env.GEMINI_API_KEY) {
    try {
      return await parseWithLLM(transcript, inventory);
    } catch (err) {
      console.warn('LLM failed, using regex fallback:', err.message);
    }
  }
  return parseCommand(transcript);
}

// ── routes ────────────────────────────────────────────────────────────────────

app.get('/api/inventory', (_req, res) => {
  res.json(getInventory());
});

app.get('/api/transactions', (_req, res) => {
  res.json(getHistory());
});

// Standalone transcribe — Whisper only, no DB writes
app.post('/api/transcribe', upload.single('audio_file'), async (req, res) => {
  const tempPath = req.file?.path;
  try {
    if (!req.file) return res.status(400).json({ error: 'Provide audio_file' });
    const result = await transcribeWithWhisper(tempPath, req.file.originalname);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    safeUnlink(tempPath);
  }
});

// Main voice command — STT → Gemini → SQLite → TTS audio response
app.post('/api/voice-command', upload.single('audio_file'), async (req, res) => {
  const tempPath = req.file?.path;
  try {
    // 1. Transcribe
    let transcript = req.body?.text ?? null;
    let sttMeta    = null;

    if (!transcript) {
      if (!req.file) return res.status(400).json({ error: 'Provide audio_file or text' });
      sttMeta    = await transcribeWithWhisper(tempPath, req.file.originalname);
      transcript = sttMeta.transcript;
    }

    // 2. Parse intent (LLM with live inventory context)
    const inventory = getInventory();
    const command   = await resolveCommand(transcript, inventory);

    if (!command.action || !command.product) {
      return res.json({
        success: false, transcript, command,
        message: command.reply || 'Could not understand the product or action.',
      });
    }

    // 3. DB mutation
    const item = db.prepare('SELECT * FROM products WHERE name = ?').get(command.product);
    if (!item) return res.status(404).json({ error: `Product "${command.product}" not found` });

    let message = command.reply || '';

    if (command.action === 'check') {
      if (!message) message = `You have ${item.stock} ${item.unit} of ${item.name} left.`;

    } else if (command.action === 'sale') {
      const nextStock = Math.max(0, item.stock - command.quantity);
      db.prepare('UPDATE products SET stock = ? WHERE id = ?').run(nextStock, item.id);
      db.prepare('INSERT INTO transactions (product_id, action, quantity, transcript) VALUES (?, ?, ?, ?)')
        .run(item.id, 'sale', command.quantity, transcript);
      if (!message) message = `Sold ${command.quantity} ${item.unit} of ${item.name}. Remaining: ${nextStock}.`;

    } else if (command.action === 'restock') {
      const nextStock = item.stock + command.quantity;
      db.prepare('UPDATE products SET stock = ? WHERE id = ?').run(nextStock, item.id);
      db.prepare('INSERT INTO transactions (product_id, action, quantity, transcript) VALUES (?, ?, ?, ?)')
        .run(item.id, 'restock', command.quantity, transcript);
      if (!message) message = `Added ${command.quantity} ${item.unit} of ${item.name}. New stock: ${nextStock}.`;
    }

    // 4. TTS — generate audio and send as base64 alongside JSON
    let audioBase64 = null;
    if (process.env.OPENAI_API_KEY) {
      try {
        const audioBuf = await speakWithOpenAI(message);
        audioBase64 = audioBuf.toString('base64');
      } catch (err) {
        console.warn('TTS failed:', err.message);
      }
    }

    res.json({
      success: true,
      transcript,
      command,
      message,
      audio: audioBase64,          // base64 mp3 — client plays this
      inventory: getInventory(),
      history: getHistory(),
      sttMeta,
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    safeUnlink(tempPath);
  }
});

const port = process.env.PORT || 5001;
await app.listen(port);
console.log(`Bolti Dukaan server ▶  http://localhost:${port}`);
