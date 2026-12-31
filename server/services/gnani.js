import fs from 'node:fs';
import path from 'node:path';

// Map file extensions to the MIME type Gnani / ffmpeg expects.
// MediaRecorder on Chrome/Safari outputs webm (Opus); Firefox can output ogg.
function mimeForFile(filename) {
  const ext = path.extname(filename).toLowerCase();
  const map = {
    '.webm': 'audio/webm',
    '.ogg':  'audio/ogg',
    '.wav':  'audio/wav',
    '.mp3':  'audio/mpeg',
    '.m4a':  'audio/mp4',
    '.mp4':  'audio/mp4',
  };
  return map[ext] ?? 'audio/webm';
}

export async function transcribeAudio(filePath, originalName = 'clip.webm') {
  if (process.env.MOCK_GNANI === 'true' || !process.env.GNANI_API_KEY) {
    return {
      success: true,
      transcript: 'I sold five packets of rice',
      model: 'prisma-v3.0-mock',
      detected_language_code: 'en-IN',
    };
  }

  const buffer   = fs.readFileSync(filePath);
  const mime     = mimeForFile(originalName);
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
