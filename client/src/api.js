const BASE = 'http://localhost:5001';

export async function fetchInventory() {
  const res = await fetch(`${BASE}/api/inventory`);
  if (!res.ok) throw new Error('Failed to fetch inventory');
  return res.json();
}

export async function fetchTransactions() {
  const res = await fetch(`${BASE}/api/transactions`);
  if (!res.ok) throw new Error('Failed to fetch transactions');
  return res.json();
}

export async function fetchSuggestions() {
  const res = await fetch(`${BASE}/api/suggestions`);
  if (!res.ok) throw new Error('Failed to fetch suggestions');
  return res.json();
}

export async function sendTextCommand(text) {
  const form = new FormData();
  form.append('text', text);
  const res = await fetch(`${BASE}/api/voice-command`, { method: 'POST', body: form });
  return res.json();
}

export async function sendAudioCommand(blob, filename = 'clip.webm') {
  const form = new FormData();
  form.append('audio_file', blob, filename);
  const res = await fetch(`${BASE}/api/voice-command`, { method: 'POST', body: form });
  return res.json();
}
