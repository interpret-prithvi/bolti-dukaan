import { useState } from 'react';
import { useRecorder } from '../hooks/useRecorder';

const SAMPLES = [
  { label: '📉 Sold 5 rice',      text: 'Sold 5 packets of rice' },
  { label: '📦 Restock 10 sugar', text: 'Restock 10 kg sugar' },
  { label: '🔍 Check milk',       text: 'Check milk stock' },
  { label: '📉 Give 3 oil',       text: 'Give 3 bottles of oil' },
  { label: '📦 Add 20 rice',      text: 'Add 20 packets of rice' },
];

function fmt(s) {
  return `${String(Math.floor(s / 60)).padStart(2,'0')}:${String(s % 60).padStart(2,'0')}`;
}

export default function CommandPanel({ onResult, loading }) {
  const [text, setText] = useState('');

  // onTranscript fires automatically when browser finishes hearing speech
  const { recording, elapsed, micError, startRecording, stopRecording } = useRecorder(
    (transcript) => {
      if (transcript) onResult({ type: 'text', value: transcript });
    }
  );

  async function handleText(e) {
    e.preventDefault();
    if (!text.trim()) return;
    await onResult({ type: 'text', value: text.trim() });
    setText('');
  }

  function handleMic() {
    if (recording) stopRecording();
    else startRecording();
  }

  const busy = loading;

  return (
    <div className="cmd-panel">

      {/* ── mic FAB ── */}
      <div className="mic-center">
        <div className="mic-hint">
          {recording
            ? '🔴 Listening… speak now, auto-submits when you stop'
            : 'Tap · speak · auto-submits when done'}
        </div>

        <button
          className={`mic-fab${recording ? ' mic-fab--rec' : ''}`}
          onClick={handleMic}
          disabled={busy}
          aria-label={recording ? 'Stop' : 'Speak'}
        >
          <span className="fab-icon">{recording ? '⏹' : '🎙'}</span>
          <span className="fab-label">
            {recording ? `Stop  ${fmt(elapsed)}` : 'Speak'}
          </span>
        </button>

        <div className="mic-examples">
          <span className="mic-eg">"Bhai paanch chawal de do"</span>
          <span className="mic-eg-sep">·</span>
          <span className="mic-eg">"Which item is lowest?"</span>
        </div>

        {micError && <p className="mic-error">{micError}</p>}
      </div>

      {/* ── divider ── */}
      <div className="cmd-divider"><span>or type below</span></div>

      {/* ── text input ── */}
      <form className="text-row" onSubmit={handleText}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder='e.g. "bhai paanch chawal de do"'
          disabled={busy}
          className="cmd-input"
        />
        <button type="submit" className="send-btn" disabled={busy || !text.trim()}>
          Send
        </button>
      </form>

      {/* ── quick samples ── */}
      <p className="samples-label">Quick demo</p>
      <div className="samples">
        {SAMPLES.map((s) => (
          <button
            key={s.text}
            className="sample-btn"
            disabled={busy}
            onClick={() => onResult({ type: 'text', value: s.text })}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}
