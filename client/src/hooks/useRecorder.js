import { useRef, useState } from 'react';

export function useRecorder(onTranscript) {
  const [recording, setRecording] = useState(false);
  const [elapsed,   setElapsed]   = useState(0);
  const [micError,  setMicError]  = useState(null);
  const recRef   = useRef(null);
  const timerRef = useRef(null);

  function startRecording() {
    setMicError(null);

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setMicError('Use Chrome or Edge for voice input.');
      return;
    }

    const rec = new SR();
    rec.lang             = 'hi-IN'; // Chrome handles Hindi + English + Hinglish
    rec.interimResults   = false;
    rec.maxAlternatives  = 1;
    rec.continuous       = false;

    rec.onstart = () => {
      setRecording(true);
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed(s => s + 1), 1000);
    };

    // fires automatically when browser detects end of speech
    rec.onresult = (e) => {
      const text = e.results[0][0].transcript.trim();
      if (text) onTranscript(text);  // send immediately — no need to tap Stop
    };

    rec.onend = () => {
      setRecording(false);
      clearInterval(timerRef.current);
      recRef.current = null;
    };

    rec.onerror = (e) => {
      setRecording(false);
      clearInterval(timerRef.current);
      recRef.current = null;
      if (e.error === 'no-speech') return; // silence is fine, just reset
      const msg =
        e.error === 'not-allowed' ? 'Mic blocked — allow microphone in browser settings.' :
        e.error === 'network'     ? 'Network error during speech recognition.' :
        `Mic error: ${e.error}`;
      setMicError(msg);
    };

    recRef.current = rec;
    rec.start();
  }

  function stopRecording() {
    if (recRef.current) {
      recRef.current.stop(); // onresult fires before onend if speech was detected
    }
  }

  return { recording, elapsed, micError, startRecording, stopRecording };
}
