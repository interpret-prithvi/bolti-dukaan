import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fs from 'node:fs';
import db from './db.js';
import { transcribeAudio } from './services/gnani.js';
import { parseCommand }    from './services/parser.js';
import { parseWithLLM }    from './services/llmParser.js';

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ dest: 'uploads/' });

// ── helpers ──────────────────────────────────────────────────────────────────

function safeUnlink(path) {
  try {
    if (path && fs.existsSync(path)) fs.unlinkSync(path);
  } catch (_) {}
}

// ── intent parsing: LLM first, regex fallback ────────────────────────────────
async function resolveCommand(transcript) {
  if (process.env.GEMINI_API_KEY) {
    try {
      return await parseWithLLM(transcript);
    } catch (err) {
      console.warn('LLM parser failed, falling back to regex:', err.message);
    }
  }
  return parseCommand(transcript);
}

// ── routes ───────────────────────────────────────────────────────────────────

app.get('/api/inventory', (_req, res) => {
  const items = db.prepare('SELECT * FROM products ORDER BY name').all();
  res.json(items);
});

app.get('/api/transactions', (_req, res) => {
  const rows = db.prepare(`
    SELECT t.id, t.action, t.quantity, t.transcript, t.created_at,
           p.name AS product, p.unit
    FROM transactions t
    JOIN products p ON p.id = t.product_id
    ORDER BY t.id DESC
    LIMIT 50
  `).all();
  res.json(rows);
});

// Standalone transcribe — just returns transcript, no DB writes
app.post('/api/transcribe', upload.single('audio_file'), async (req, res) => {
  const tempPath = req.file?.path;
  try {
    if (!req.file) return res.status(400).json({ error: 'Provide audio_file' });
    const sttMeta = await transcribeAudio(tempPath, req.file.originalname);
    res.json(sttMeta);
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    safeUnlink(tempPath);
  }
});

// Voice command — accepts audio_file OR plain text body { text }
app.post('/api/voice-command', upload.single('audio_file'), async (req, res) => {
  const tempPath = req.file?.path;
  try {
    let transcript = req.body?.text ?? null;
    let sttMeta = null;

    if (!transcript) {
      if (!req.file) return res.status(400).json({ error: 'Provide audio_file or text' });
      sttMeta = await transcribeAudio(tempPath, req.file.originalname);
      transcript = sttMeta.transcript;
    }

    const command = await resolveCommand(transcript);
    if (!command.action || !command.product) {
      return res.json({
        success: false,
        transcript,
        command,
        message: 'Could not understand the product or action from that input.',
      });
    }

    const item = db.prepare('SELECT * FROM products WHERE name = ?').get(command.product);
    if (!item) {
      return res.status(404).json({ error: `Product "${command.product}" not found` });
    }

    let message = '';
    if (command.action === 'check') {
      message = `You have ${item.stock} ${item.unit} of ${item.name} left.`;
    } else if (command.action === 'sale') {
      const nextStock = Math.max(0, item.stock - command.quantity);
      db.prepare('UPDATE products SET stock = ? WHERE id = ?').run(nextStock, item.id);
      db.prepare('INSERT INTO transactions (product_id, action, quantity, transcript) VALUES (?, ?, ?, ?)')
        .run(item.id, 'sale', command.quantity, transcript);
      message = `Sold ${command.quantity} ${item.unit} of ${item.name}. Remaining: ${nextStock}.`;
    } else if (command.action === 'restock') {
      const nextStock = item.stock + command.quantity;
      db.prepare('UPDATE products SET stock = ? WHERE id = ?').run(nextStock, item.id);
      db.prepare('INSERT INTO transactions (product_id, action, quantity, transcript) VALUES (?, ?, ?, ?)')
        .run(item.id, 'restock', command.quantity, transcript);
      message = `Added ${command.quantity} ${item.unit} of ${item.name}. New stock: ${nextStock}.`;
    }

    const updated = db.prepare('SELECT * FROM products ORDER BY name').all();
    const history = db.prepare(`
      SELECT t.id, t.action, t.quantity, t.transcript, t.created_at,
             p.name AS product, p.unit
      FROM transactions t
      JOIN products p ON p.id = t.product_id
      ORDER BY t.id DESC LIMIT 50
    `).all();

    res.json({ success: true, transcript, command, message, inventory: updated, history, sttMeta });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    safeUnlink(tempPath);
  }
});

const port = process.env.PORT || 5001;
await app.listen(port);
console.log(`Bolti Dukaan server ▶  http://localhost:${port}`);
