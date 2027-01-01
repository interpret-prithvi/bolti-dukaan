import fs from 'node:fs';
import path from 'node:path';

// Gnani supported formats: flac, mp3, ogg, m4a, wav, aac
function mimeForFile(filename) {
  const ext = path.extname(filename).toLowerCase();
  const map = {
    '.wav':  'audio/wav',
    '.mp3':  'audio/mpeg',
    '.ogg':  'audio/ogg',
    '.m4a':  'audio/mp4',
    '.aac':  'audio/aac',
    '.flac': 'audio/flac',
  };
  return map[ext] ?? 'audio/wav';
}

export async function transcribeAudio(filePath, originalName = 'clip.wav') {
  if (process.env.MOCK_GNANI === 'true' || !process.env.GNANI_API_KEY) {
    return {
      success: true,
      transcript: 'I sold five packets of rice',
      model: 'prisma-v3.0-mock',
      detected_language_code: 'en-IN',
    };
  }

  const buffer    = fs.readFileSync(filePath);
  const mime      = mimeForFile(originalName);
  const audioBlob = new Blob([buffer], { type: mime });

  const form = new FormData();
  form.append('audio_file', audioBlob, originalName);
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
