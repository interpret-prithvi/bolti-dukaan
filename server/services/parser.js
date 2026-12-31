const NUMBER_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};

export function parseCommand(transcript) {
  const text = transcript.toLowerCase();

  let action = null;
  if (/\b(sold|sell|give|minus|remove)\b/.test(text)) action = 'sale';
  else if (/\b(add|restock|bought|buy|plus|received)\b/.test(text)) action = 'restock';
  else if (/\b(how many|stock|left|check)\b/.test(text)) action = 'check';

  let quantity = 1;
  const digitMatch = text.match(/\b(\d+)\b/);
  if (digitMatch) {
    quantity = Number(digitMatch[1]);
  } else {
    for (const [word, val] of Object.entries(NUMBER_WORDS)) {
      if (new RegExp(`\\b${word}\\b`).test(text)) {
        quantity = val;
        break;
      }
    }
  }

  const products = ['rice', 'sugar', 'milk', 'oil'];
  const product = products.find((p) => text.includes(p)) || null;

  return { action, product, quantity };
}