export default function ResultCard({ result, onReplay }) {
  if (!result) return null;

  const { success, transcript, command, message, sttMeta, error } = result;

  if (error) {
    return (
      <div className="receipt receipt--error">
        <p className="receipt-title">Error</p>
        <p className="receipt-err">{error}</p>
      </div>
    );
  }

  const model   = sttMeta?.model ?? 'text-input';
  const isMock  = model.includes('mock');
  const latency = sttMeta?.end_to_end_latency
    ? `${Math.round(sttMeta.end_to_end_latency * 1000)}ms`
    : null;

  const parserSource = command?._source; // 'llm' | 'regex' | undefined

  const actionColor = {
    sale:    'chip--sale',
    restock: 'chip--restock',
    check:   'chip--check',
  }[command?.action] ?? '';

  return (
    <div className={`receipt${success ? '' : ' receipt--warn'}`}>
      {/* header row */}
      <div className="receipt-head">
        <span className="receipt-title">Last command</span>
        <div className="receipt-pills">
          {/* STT pill */}
          <span className={`stt-pill${isMock ? ' stt-pill--mock' : ' stt-pill--live'}`}>
            {isMock ? '🧪 mock' : `🟢 ${model}`}
            {latency && <span className="num stt-latency"> · {latency}</span>}
          </span>
          {/* Parser pill */}
          {parserSource && (
            <span className={`stt-pill${parserSource === 'llm' ? ' stt-pill--live' : ' stt-pill--mock'}`}>
              {parserSource === 'llm' ? '🧠 Gemini' : '⚙️ regex'}
            </span>
          )}
        </div>
      </div>

      {/* transcript */}
      <p className="receipt-transcript">&#8220;{transcript}&#8221;</p>

      {/* parsed chips */}
      <div className="chip-row">
        {command?.action   && <span className={`chip ${actionColor}`}>{command.action}</span>}
        {command?.product  && <span className="chip chip--product">{command.product}</span>}
        {command?.quantity != null && (
          <span className="chip chip--qty"><span className="num">{command.quantity}</span> units</span>
        )}
      </div>

      {/* confirmation */}
      {message && (
        <div className="receipt-msg">
          <span className="receipt-msg-text">{message}</span>
          <button
            className="replay-btn"
            onClick={onReplay}
            title="Replay voice"
            aria-label="Replay confirmation"
          >
            🔊
          </button>
        </div>
      )}
    </div>
  );
}
