import { useState } from 'react';
import { useRecorder } from '../hooks/useRecorder';

const SAMPLES = [
  { label: '📉 Sold 5 rice',        text: 'Sold 5 packets of rice' },
  { label: '📦 Restock 10 sugar',   text: 'Restock 10 kg sugar' },
  { label: '🔍 Check milk',         text: 'Check milk stock' },
  { label: '📉 Give 3 oil',         text: 'Give 3 bottles of oil' },
  { label: '📦 Add 20 rice',        text: 'Add 20 packets of rice' },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    icon: '🏪',
    heading: 'The problem',
    body: 'Running a kirana shop means 300+ transactions a day — logging stock by hand during rush hour leads to errors, missed sales, and shelves running empty without warning.',
  },
  {
    step: '02',
    icon: '🎙',
    heading: 'Just speak',
    body: 'Tap the mic, say what happened — in Hindi, English, or Hinglish. "Bhai paanch chawal de do" or "Sold 5 rice" — both work. Tap again to stop.',
  },
  {
    step: '03',
    icon: '🧠',
    heading: 'AI understands',
    body: 'Gnani STT converts your voice to text. Gemini reads it with live stock context and extracts the exact action, product, and quantity — even from casual speech.',
  },
  {
    step: '04',
    icon: '📊',
    heading: 'Shelf updated',
    body: 'Stock is updated instantly. The AI also tells you how far each item is from full capacity and flags what needs restocking — before your customer asks.',
  },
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

      {/* ── how it works ── */}
      <div className="how-it-works">
        {HOW_IT_WORKS.map((item) => (
          <div key={item.step} className="how-card">
            <div className="how-step">{item.step}</div>
            <div className="how-icon">{item.icon}</div>
            <div className="how-body">
              <p className="how-heading">{item.heading}</p>
              <p className="how-text">{item.body}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── mic FAB ── */}
      <div className="mic-center">
        <div className="mic-hint">
          {recording
            ? 'Listening… tap to stop'
            : 'Tap · speak your command · tap to stop'}
        </div>

        <button
          className={`mic-fab${recording ? ' mic-fab--rec' : ''}${converting ? ' mic-fab--enc' : ''}`}
          onClick={handleMic}
          disabled={busy}
          aria-label={recording ? 'Stop recording' : 'Start recording'}
        >
          {converting
            ? <span className="fab-icon">⏳</span>
            : recording
            ? <span className="fab-icon">⏹</span>
            : <span className="fab-icon">🎙</span>}
          <span className="fab-label">
            {converting ? 'Encoding…' : recording ? `Stop  ${fmt(elapsed)}` : 'Speak'}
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
