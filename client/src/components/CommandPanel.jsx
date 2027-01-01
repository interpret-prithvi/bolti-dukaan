import { useState } from 'react';
import { useRecorder } from '../hooks/useRecorder';

const SAMPLES = [
  'Sold 5 packets of rice',
  'Restock 10 kg sugar',
  'Check milk stock',
  'Give 3 bottles of oil',
  'Add 20 packets of rice',
];

function fmt(s) {
  const m = String(Math.floor(s / 60)).padStart(2, '0');
  const sec = String(s % 60).padStart(2, '0');
  return `${m}:${sec}`;
}

export default function CommandPanel({ onResult, loading }) {
  const [text, setText] = useState('');
  const { recording, elapsed, converting, startRecording, stopRecording } = useRecorder();

  async function handleText(e) {
    e.preventDefault();
    if (!text.trim()) return;
    await onResult({ type: 'text', value: text.trim() });
    setText('');
  }

  async function handleMicClick() {
    if (recording) {
      const result = await stopRecording();
      if (result) await onResult({ type: 'audio', value: result.blob, filename: result.filename });
    } else {
      await startRecording();
    }
  }

  return (
    <div className="cmd-panel">
      {/* ── mic ── */}
      <div className="mic-wrap">
        <button
          className={`mic-btn${recording ? ' mic-btn--rec' : ''}`}
          onClick={handleMicClick}
          disabled={loading}
          aria-label={recording ? 'Stop recording' : 'Start recording'}
        >
          <span className="mic-icon">{recording ? '⏹' : '🎙'}</span>
          <span className="mic-label">{recording ? 'Stop' : 'Record'}</span>
        </button>

        {recording && (
          <span className="rec-status">
            <span className="rec-dot" />
            <span className="rec-timer num">{fmt(elapsed)}</span>
          </span>
        )}
        {converting && <span className="rec-status">⏳ Encoding…</span>}
      </div>

      {/* ── divider ── */}
      <div className="cmd-divider"><span>or type a command</span></div>

      {/* ── text input ── */}
      <form className="text-row" onSubmit={handleText}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder='e.g. "Sold 5 packets of rice"'
          disabled={loading}
          className="cmd-input"
        />
        <button type="submit" className="send-btn" disabled={loading || !text.trim()}>
          Send
        </button>
      </form>

      {/* ── quick samples ── */}
      <p className="samples-label">Quick demo</p>
      <div className="samples">
        {SAMPLES.map((s) => (
          <button
            key={s}
            className="sample-btn"
            disabled={loading}
            onClick={() => onResult({ type: 'text', value: s })}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
