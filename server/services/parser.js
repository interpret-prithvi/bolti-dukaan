// Regex-based fallback parser — used when LLM is unavailable or errors out.
// Handles common English phrases only.

const NUMBER_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20,
};

export function parseCommand(transcript) {
  const text = transcript.toLowerCase();

  let action = null;
  if (/\b(sold|sell|give|minus|remove|bech|diya)\b/.test(text))         action = 'sale';
  else if (/\b(add|restock|bought|buy|plus|received|daal|laya)\b/.test(text)) action = 'restock';
  else if (/\b(how many|stock|left|check|kitna|bacha)\b/.test(text))    action = 'check';

  let quantity = 1;
  const digitMatch = text.match(/\b(\d+)\b/);
  if (digitMatch) {
    quantity = Number(digitMatch[1]);
  } else {
    for (const [word, val] of Object.entries(NUMBER_WORDS)) {
      if (new RegExp(`\\b${word}\\b`).test(text)) { quantity = val; break; }
    }
  }

  const products = ['rice', 'sugar', 'milk', 'oil'];
  const product  = products.find((p) => text.includes(p)) ?? null;

  return { action, product, quantity, _source: 'regex' };
}
