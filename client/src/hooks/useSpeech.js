import { useRef, useState } from 'react';

export function useSpeech() {
  const [muted, setMuted] = useState(false);
  const muteRef = useRef(false);

  function speak(text) {
    if (muteRef.current) return;
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    // Pick the best available voice — prefer a natural-sounding English/Indian one
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find((v) =>
      /en-IN|en-GB|Rishi|Veena|Moira/i.test(v.name + v.lang)
    ) || voices.find((v) => /en/i.test(v.lang));
    if (preferred) utt.voice = preferred;
    utt.lang  = 'en-IN';
    utt.rate  = 0.95;
    utt.pitch = 1.05;
    window.speechSynthesis.speak(utt);
  }

  function toggleMute() {
    muteRef.current = !muteRef.current;
    setMuted(muteRef.current);
    if (muteRef.current) window.speechSynthesis?.cancel();
  }

  return { speak, muted, toggleMute };
}
