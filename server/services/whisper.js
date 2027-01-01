import OpenAI from 'openai';
import fs from 'node:fs';

let client = null;
function getClient() {
  if (!client) client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}

export async function transcribeWithWhisper(filePath, originalName = 'clip.wav') {
  const openai = getClient();
  const transcription = await openai.audio.transcriptions.create({
    file: fs.createReadStream(filePath),
    model: 'whisper-1',
    language: 'hi',        // handles Hindi, Hinglish, English
    response_format: 'text',
  });
  return {
    transcript: transcription.trim(),
    model: 'whisper-1',
  };
}
