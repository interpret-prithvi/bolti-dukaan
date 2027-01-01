import OpenAI from 'openai';

let client = null;
function getClient() {
  if (!client) client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}

// Returns a Buffer of mp3 audio
export async function speakWithOpenAI(text, voice = 'nova') {
  const openai = getClient();
  const response = await openai.audio.speech.create({
    model: 'tts-1',
    voice,           // nova = warm female, alloy = neutral, shimmer = soft
    input: text,
    response_format: 'mp3',
  });
  const buffer = Buffer.from(await response.arrayBuffer());
  return buffer;
}
