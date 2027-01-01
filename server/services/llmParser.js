import { GoogleGenerativeAI } from '@google/generative-ai';

let model = null;

function getModel() {
  if (!model) {
    if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY not set');
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    model = genAI.getGenerativeModel({
      model: 'gemini-3.5-flash-lite',
      generationConfig: { maxOutputTokens: 120, temperature: 0 },
    });
  }
  return model;
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`LLM timeout ${ms}ms`)), ms)),
  ]);
}

// inventory = [{ name, stock, unit }]
export async function parseWithLLM(transcript, inventory = []) {
  const m = getModel();

  const stockLines = inventory
    .map((p) => `  - ${p.name}: ${p.stock} ${p.unit} in stock`)
    .join('\n');

  const prompt =
    `You are a voice assistant for a kirana shop. The shopkeeper just said something.\n` +
    `Current inventory:\n${stockLines}\n\n` +
    `Command: "${transcript}"\n\n` +
    `Extract the intent and reply naturally in 1 short sentence (in the same language as the command).\n` +
    `Return ONLY valid JSON:\n` +
    `{"action":"sale|restock|check|unknown","product":"rice|sugar|milk|oil|null","quantity":<int>,"reply":"<your natural confirmation sentence>"}`;

  const result  = await withTimeout(m.generateContent(prompt), 8000);
  const raw     = result.response.text().trim()
    .replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();

  const parsed   = JSON.parse(raw);
  const PRODUCTS = ['rice', 'sugar', 'milk', 'oil'];
  const action   = ['sale', 'restock', 'check'].includes(parsed.action) ? parsed.action : null;
  const product  = PRODUCTS.includes(parsed.product) ? parsed.product : null;
  const quantity = Number.isInteger(parsed.quantity) && parsed.quantity > 0 ? parsed.quantity : 1;
  const reply    = typeof parsed.reply === 'string' ? parsed.reply : null;

  return { action, product, quantity, reply, _source: 'llm' };
}
