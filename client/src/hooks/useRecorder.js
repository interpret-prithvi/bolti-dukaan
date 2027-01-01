import { useRef, useState } from 'react';

export function useRecorder() {
  const [recording,  setRecording]  = useState(false);
  const [converting, setConverting] = useState(false);
  const [elapsed,    setElapsed]    = useState(0);
  const [micError,   setMicError]   = useState(null);
  const recRef   = useRef(null);
  const timerRef = useRef(null);

  function startRecording() {
    setMicError(null);
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setMicError('Speech recognition not supported — use Chrome or Edge.');
      return;
    }
    const rec = new SR();
    rec.lang = 'hi-IN';          // handles Hindi, Hinglish, English
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;

    rec.onstart = () => {
      setRecording(true);
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed(s => s + 1), 1000);
    };

    rec.onend = () => {
      setRecording(false);
      clearInterval(timerRef.current);
    };

    rec.onerror = (e) => {
      setRecording(false);
      clearInterval(timerRef.current);
      const msg =
        e.error === 'not-allowed'  ? 'Microphone blocked — allow mic in browser settings.' :
        e.error === 'no-speech'    ? 'No speech detected — speak clearly and try again.' :
        e.error === 'network'      ? 'Network error — check your connection.' :
        `Error: ${e.error}`;
      setMicError(msg);
    };

    recRef.current = rec;
    rec.start();
    return rec;
  }

  // Returns a promise that resolves with { transcript } when speech ends
  function stopRecording() {
    return new Promise((resolve) => {
      const rec = recRef.current;
      if (!rec) return resolve(null);

      rec.onresult = (e) => {
        const transcript = e.results[0][0].transcript;
        resolve({ transcript });
      };

      rec.onstop = () => {
        if (!recRef.current?.onresult) resolve(null);
      };

      rec.stop();
    });
  }

  return { recording, converting, elapsed, micError, startRecording, stopRecording };
}
