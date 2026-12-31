import { useRef, useState, useEffect } from 'react';

// Pick the best MIME type the browser supports and derive a safe filename.
// Gnani accepts webm/ogg containers — both decoded via ffmpeg on their end.
function bestMime() {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const m of candidates) {
    if (MediaRecorder.isTypeSupported(m)) return m;
  }
  return '';   // browser default — usually audio/webm on Chrome/Safari
}

function mimeToFilename(mime) {
  if (mime.includes('ogg')) return 'clip.ogg';
  return 'clip.webm';
}

export function useRecorder() {
  const [recording, setRecording] = useState(false);
  const [elapsed,   setElapsed]   = useState(0);
  const mediaRef  = useRef(null);
  const chunksRef = useRef([]);
  const mimeRef   = useRef('');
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
    const mime   = bestMime();
    mimeRef.current = mime;

    const options = mime ? { mimeType: mime } : {};
    const mr = new MediaRecorder(stream, options);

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
      mr.onstop = () => {
        const mime     = mimeRef.current || 'audio/webm';
        const filename = mimeToFilename(mime);
        // Keep the blob MIME consistent with what MediaRecorder actually used
        const blob = new Blob(chunksRef.current, { type: mime });
        mr.stream.getTracks().forEach((t) => t.stop());
        mediaRef.current = null;
        setRecording(false);
        resolve({ blob, filename });
      };
      mr.stop();
    });
  }

  return { recording, elapsed, startRecording, stopRecording };
}
