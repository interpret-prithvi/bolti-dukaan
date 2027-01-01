import { useRef, useState, useEffect } from 'react';

// ── WAV encoder ──────────────────────────────────────────────────────────────
// Converts a decoded AudioBuffer → 16-bit PCM WAV Blob.
// Gnani supported formats: flac, mp3, ogg, m4a, wav, aac.  WAV is safest.
function audioBufferToWav(buffer) {
  const numChannels = 1;                        // mono — STT doesn't need stereo
  const sampleRate  = buffer.sampleRate;
  const samples     = buffer.getChannelData(0); // first channel only
  const pcm         = new Int16Array(samples.length);

  // Float32 → Int16
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }

  const dataBytes  = pcm.buffer.byteLength;
  const wavBuffer  = new ArrayBuffer(44 + dataBytes);
  const view       = new DataView(wavBuffer);

  function writeStr(offset, str) {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  }
  function writeU16(offset, v) { view.setUint16(offset, v, true); }
  function writeU32(offset, v) { view.setUint32(offset, v, true); }

  writeStr(0,  'RIFF');
  writeU32(4,  36 + dataBytes);
  writeStr(8,  'WAVE');
  writeStr(12, 'fmt ');
  writeU32(16, 16);                              // PCM chunk size
  writeU16(20, 1);                               // PCM format
  writeU16(22, numChannels);
  writeU32(24, sampleRate);
  writeU32(28, sampleRate * numChannels * 2);    // byte rate
  writeU16(32, numChannels * 2);                 // block align
  writeU16(34, 16);                              // bits per sample
  writeStr(36, 'data');
  writeU32(40, dataBytes);

  new Int16Array(wavBuffer, 44).set(pcm);
  return new Blob([wavBuffer], { type: 'audio/wav' });
}

// Decode the raw MediaRecorder blob → WAV blob via Web Audio API
async function convertToWav(rawBlob) {
  const arrayBuffer  = await rawBlob.arrayBuffer();
  const audioCtx     = new AudioContext();
  const decoded      = await audioCtx.decodeAudioData(arrayBuffer);
  audioCtx.close();
  return audioBufferToWav(decoded);
}

// ── hook ─────────────────────────────────────────────────────────────────────
export function useRecorder() {
  const [recording, setRecording] = useState(false);
  const [elapsed,   setElapsed]   = useState(0);
  const [converting, setConverting] = useState(false);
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
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    // Let the browser pick whatever container it supports natively
    const mr = new MediaRecorder(stream);
    chunksRef.current = [];
    mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
    mr.start();
    mediaRef.current = mr;
    setRecording(true);
  }

  function stopRecording() {
    return new Promise((resolve) => {
      const mr = mediaRef.current;
      if (!mr) return resolve(null);
      mr.onstop = async () => {
        mr.stream.getTracks().forEach((t) => t.stop());
        mediaRef.current = null;
        setRecording(false);

        // Collect whatever the browser produced (webm, ogg, …)
        const rawBlob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });

        // Convert to 16-bit PCM WAV so Gnani accepts it
        setConverting(true);
        try {
          const wavBlob = await convertToWav(rawBlob);
          resolve({ blob: wavBlob, filename: 'clip.wav' });
        } catch (err) {
          console.error('WAV conversion failed, sending raw:', err);
          resolve({ blob: rawBlob, filename: 'clip.webm' });
        } finally {
          setConverting(false);
        }
      };
      mr.stop();
    });
  }

  return { recording, elapsed, converting, startRecording, stopRecording };
}
