import fs from 'node:fs';

export async function transcribeAudio(filePath, originalName = 'clip.wav') {
  if (process.env.MOCK_GNANI === 'true' || !process.env.GNANI_API_KEY) {
    return {
      success: true,
      transcript: 'I sold five packets of rice',
      model: 'prisma-v3.0-mock',
      detected_language_code: 'en-IN',
    };
  }

  const form = new FormData();
  const buffer = fs.readFileSync(filePath);
  form.append('audio_file', new Blob([buffer]), originalName);
  form.append('model', 'prisma-v3.0');
  form.append('language_code', 'indic-auto');

  const res = await fetch('https://api.vachana.ai/stt/v3', {
    method: 'POST',
    headers: { 'X-API-Key-ID': process.env.GNANI_API_KEY },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gnani STT error (${res.status}): ${errText}`);
  }
  return res.json();
}