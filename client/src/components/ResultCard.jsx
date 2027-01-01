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

  const parserSource = command?._source;
  const actionColor  = {
    sale:    'chip--sale',
    restock: 'chip--restock',
    check:   'chip--check',
    lowest:  'chip--check',
    summary: 'chip--check',
  }[command?.action] ?? '';

  return (
    <div className={`receipt${success ? '' : ' receipt--info'}`}>
      {/* header */}
      <div className="receipt-head">
        <span className="receipt-title">Response</span>
        <div className="receipt-pills">
          <span className="stt-pill stt-pill--live">🌐 browser STT</span>
          {parserSource && (
            <span className={`stt-pill${parserSource === 'llm' ? ' stt-pill--live' : ' stt-pill--mock'}`}>
              {parserSource === 'llm' ? '🧠 Gemini' : '⚙️ regex'}
            </span>
          )}
        </div>
      </div>

      {/* transcript */}
      {transcript && (
        <p className="receipt-transcript">&#8220;{transcript}&#8221;</p>
      )}

      {/* chips — only for action commands */}
      {(command?.action || command?.product) && (
        <div className="chip-row">
          {command?.action  && <span className={`chip ${actionColor}`}>{command.action}</span>}
          {command?.product && <span className="chip chip--product">{command.product}</span>}
          {command?.quantity != null && command?.action !== 'check' && command?.action !== 'lowest' && command?.action !== 'summary' && (
            <span className="chip chip--qty"><span className="num">{command.quantity}</span> units</span>
          )}
        </div>
      )}

      {/* the actual answer — always show this */}
      {message && (
        <div className="receipt-msg">
          <span className="receipt-msg-text">{message}</span>
          <button className="replay-btn" onClick={onReplay} title="Replay">🔊</button>
        </div>
      )}
    </div>
  );
}
