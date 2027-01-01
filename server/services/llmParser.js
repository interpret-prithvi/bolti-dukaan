import { GoogleGenerativeAI } from '@google/generative-ai';

const KNOWN_PRODUCTS = ['rice', 'sugar', 'milk', 'oil'];

// Minimal prompt — fewer tokens = faster response
const PROMPT_PREFIX =
  `Kirana shop voice command. Extract intent. Known products: rice, sugar, milk, oil.\n` +
  `Reply with ONLY JSON: {"action":"sale|restock|check|unknown","product":"<name or null>","quantity":<int>}\n` +
  `Command: `;

let model = null;

function getModel() {
  if (!model) {
    if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY not set');
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    model = genAI.getGenerativeModel({
      model: 'gemini-3.5-flash-lite',
      generationConfig: {
        maxOutputTokens: 60,
        temperature: 0,
      },
    });
  }
  return model;
}

// Hard timeout — falls back to regex if Gemini takes > 8 s
function withTimeout(promise, ms) {
  const timer = new Promise((_, reject) =>
    setTimeout(() => reject(new Error(`LLM timeout after ${ms}ms`)), ms)
  );
  return Promise.race([promise, timer]);
}

export async function parseWithLLM(transcript) {
  const m      = getModel();
  const prompt = PROMPT_PREFIX + `"${transcript}"`;

  const result = await withTimeout(m.generateContent(prompt), 8000);
  const raw    = result.response.text().trim()
    .replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();

  const parsed   = JSON.parse(raw);
  const action   = ['sale', 'restock', 'check'].includes(parsed.action) ? parsed.action : null;
  const product  = KNOWN_PRODUCTS.includes(parsed.product) ? parsed.product : null;
  const quantity = Number.isInteger(parsed.quantity) && parsed.quantity > 0 ? parsed.quantity : 1;

  return { action, product, quantity, _source: 'llm' };
}
