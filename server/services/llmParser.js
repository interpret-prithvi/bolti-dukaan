import { GoogleGenerativeAI } from '@google/generative-ai';

const PRODUCTS = ['rice', 'sugar', 'milk', 'oil'];

let model = null;

function getModel() {
  if (!model) {
    if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY not set');
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    model = genAI.getGenerativeModel({
      model: 'gemini-3.5-flash-lite',
      generationConfig: { maxOutputTokens: 150, temperature: 0 },
    });
  }
  return model;
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`LLM timeout ${ms}ms`)), ms)
    ),
  ]);
}

export async function parseWithLLM(transcript, inventory = []) {
  const m = getModel();

  const stockLines = inventory
    .map((p) => `  - ${p.name}: ${p.stock}/${p.capacity ?? '?'} ${p.unit} (${p.capacity ? Math.round((p.stock/p.capacity)*100) : '?'}% full)`)
    .join('\n');

  const prompt =
    `You are a voice assistant for a kirana shop.\n` +
    `Current inventory:\n${stockLines}\n\n` +
    `Shopkeeper said: "${transcript}"\n\n` +
    `Actions available:\n` +
    `  sale     = selling/giving a product to a customer\n` +
    `  restock  = adding/receiving new stock\n` +
    `  check    = asking about a specific product's stock\n` +
    `  lowest   = asking which item has the least stock overall (product = null)\n` +
    `  summary  = asking for full stock overview (product = null)\n` +
    `  unknown  = anything else\n\n` +
    `Reply naturally in 1 sentence using the SAME language as the command.\n` +
    `For "lowest" and "summary" actions, answer from the inventory data above.\n` +
    `Return ONLY valid JSON — no markdown:\n` +
    `{"action":"sale|restock|check|lowest|summary|unknown","product":"rice|sugar|milk|oil|null","quantity":<int>,"reply":"<answer>"}`;

  const result = await withTimeout(m.generateContent(prompt), 8000);
  const raw    = result.response.text().trim()
    .replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();

  const parsed   = JSON.parse(raw);
  const action   = ['sale','restock','check','lowest','summary'].includes(parsed.action)
    ? parsed.action : null;
  const product  = PRODUCTS.includes(parsed.product) ? parsed.product : null;
  const quantity = Number.isInteger(parsed.quantity) && parsed.quantity > 0
    ? parsed.quantity : 1;
  const reply    = typeof parsed.reply === 'string' ? parsed.reply : null;

  return { action, product, quantity, reply, _source: 'llm' };
}
