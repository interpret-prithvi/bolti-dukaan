import { useRef, useState } from 'react';

export function useSpeech() {
  const [muted, setMuted] = useState(false);
  const muteRef = useRef(false);

  function speak(text) {
    if (muteRef.current) return;
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = 'en-IN';
    utt.rate = 1;
    window.speechSynthesis.speak(utt);
  }

  function toggleMute() {
    muteRef.current = !muteRef.current;
    setMuted(muteRef.current);
    if (muteRef.current) window.speechSynthesis?.cancel();
  }

  return { speak, muted, toggleMute };
}
