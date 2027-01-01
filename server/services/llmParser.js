import { GoogleGenerativeAI } from '@google/generative-ai';

// Known products — LLM normalises to these names.
// Add new products here as the shop grows.
const KNOWN_PRODUCTS = ['rice', 'sugar', 'milk', 'oil'];

const SYSTEM_PROMPT = `You are an inventory assistant for a small Indian kirana shop.
Extract the intent from the shopkeeper's voice command (may be English, Hindi, or Hinglish).

Known products: ${KNOWN_PRODUCTS.join(', ')}

Return ONLY a single valid JSON object — no markdown, no explanation:
{
  "action":   "sale" | "restock" | "check" | "unknown",
  "product":  "<product name from the known list, lowercase, or null if unclear>",
  "quantity": <integer, default 1 if not mentioned>
}

Examples:
"Sold 5 packets of rice"           → {"action":"sale","product":"rice","quantity":5}
"bhai paanch chawal de do"         → {"action":"sale","product":"rice","quantity":5}
"restock karo das kilo cheeni"     → {"action":"restock","product":"sugar","quantity":10}
"kitna doodh bacha hai"            → {"action":"check","product":"milk","quantity":1}
"add 20 oil bottles"               → {"action":"restock","product":"oil","quantity":20}
"give me three packets of milk"    → {"action":"sale","product":"milk","quantity":3}`;

let genAI = null;
let model = null;

function getModel() {
  if (!model) {
    if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY not set');
    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    model = genAI.getGenerativeModel({ model: 'gemini-3.5-flash-lite' });
  }
  return model;
}

export async function parseWithLLM(transcript) {
  const m = getModel();
  const prompt = `${SYSTEM_PROMPT}\n\nCommand: "${transcript}"`;

  const result = await m.generateContent(prompt);
  const raw    = result.response.text().trim();

  // Strip any accidental markdown fences
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();

  const parsed = JSON.parse(cleaned);

  // Normalise and validate
  const action   = ['sale', 'restock', 'check'].includes(parsed.action) ? parsed.action : null;
  const product  = KNOWN_PRODUCTS.includes(parsed.product) ? parsed.product : null;
  const quantity = Number.isInteger(parsed.quantity) && parsed.quantity > 0 ? parsed.quantity : 1;

  return { action, product, quantity, _source: 'llm' };
}
