import { useRef, useState, useEffect } from 'react';

// Float32 PCM → 16-bit PCM WAV blob
function audioBufferToWav(buffer) {
  const samples    = buffer.getChannelData(0);
  const pcm        = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    pcm[i]  = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const dataBytes = pcm.buffer.byteLength;
  const wav       = new ArrayBuffer(44 + dataBytes);
  const v         = new DataView(wav);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + dataBytes, true);
  str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, buffer.sampleRate, true);
  v.setUint32(28, buffer.sampleRate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, dataBytes, true);
  new Int16Array(wav, 44).set(pcm);
  return new Blob([wav], { type: 'audio/wav' });
}

async function toWav(blob) {
  const ctx     = new AudioContext();
  const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
  ctx.close();
  return audioBufferToWav(decoded);
}

export function useRecorder() {
  const [recording,  setRecording]  = useState(false);
  const [converting, setConverting] = useState(false);
  const [elapsed,    setElapsed]    = useState(0);
  const [micError,   setMicError]   = useState(null);
  const mediaRef  = useRef(null);
  const chunksRef = useRef([]);
  const timerRef  = useRef(null);

  useEffect(() => {
    if (recording) {
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed((s) => s + 1), 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [recording]);

  async function startRecording() {
    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr     = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.start();
      mediaRef.current = mr;
      setRecording(true);
    } catch (err) {
      const msg = err.name === 'NotAllowedError'
        ? 'Microphone blocked. Allow mic access in your browser and try again.'
        : err.name === 'NotFoundError'
        ? 'No microphone found. Plug one in or use the text input below.'
        : `Mic error: ${err.message}`;
      setMicError(msg);
    }
  }

  function stopRecording() {
    return new Promise((resolve) => {
      const mr = mediaRef.current;
      if (!mr) return resolve(null);
      mr.onstop = async () => {
        mr.stream.getTracks().forEach((t) => t.stop());
        mediaRef.current = null;
        setRecording(false);
        const raw = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        setConverting(true);
        try {
          resolve({ blob: await toWav(raw), filename: 'clip.wav' });
        } catch {
          resolve({ blob: raw, filename: 'clip.webm' });
        } finally {
          setConverting(false);
        }
      };
      mr.stop();
    });
  }

  return { recording, converting, elapsed, micError, startRecording, stopRecording };
}
