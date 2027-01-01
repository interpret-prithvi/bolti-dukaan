import { useState } from 'react';
import { useRecorder } from '../hooks/useRecorder';

const SAMPLES = [
  { label: '📉 Sold 5 rice',        text: 'Sold 5 packets of rice' },
  { label: '📦 Restock 10 sugar',   text: 'Restock 10 kg sugar' },
  { label: '🔍 Check milk',         text: 'Check milk stock' },
  { label: '📉 Give 3 oil',         text: 'Give 3 bottles of oil' },
  { label: '📦 Add 20 rice',        text: 'Add 20 packets of rice' },
];

function fmt(s) {
  return `${String(Math.floor(s / 60)).padStart(2,'0')}:${String(s % 60).padStart(2,'0')}`;
}

export default function CommandPanel({ onResult, loading }) {
  const [text, setText] = useState('');
  const { recording, converting, elapsed, micError, startRecording, stopRecording } = useRecorder();

  async function handleText(e) {
    e.preventDefault();
    if (!text.trim()) return;
    await onResult({ type: 'text', value: text.trim() });
    setText('');
  }

  async function handleMic() {
    if (recording) {
      const res = await stopRecording();
      if (res) await onResult({ type: 'audio', value: res.blob, filename: res.filename });
    } else {
      await startRecording();
    }
  }

  const busy = loading || converting;

  return (
    <div className="cmd-panel">

      {/* ── big mic button ── */}
      <div className="mic-center">
        <button
          className={`mic-fab${recording ? ' mic-fab--rec' : ''}${converting ? ' mic-fab--enc' : ''}`}
          onClick={handleMic}
          disabled={busy}
          aria-label={recording ? 'Stop' : 'Record'}
        >
          {converting
            ? <span className="fab-icon">⏳</span>
            : recording
            ? <span className="fab-icon">⏹</span>
            : <span className="fab-icon">🎙</span>}
          <span className="fab-label">
            {converting ? 'Encoding…' : recording ? `Stop  ${fmt(elapsed)}` : 'Hold to speak'}
          </span>
        </button>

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
