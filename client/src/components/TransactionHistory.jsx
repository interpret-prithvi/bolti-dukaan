function timeStr(raw) {
  const d = new Date(raw);
  return isNaN(d) ? raw : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export default function TransactionHistory({ history }) {
  if (!history.length) return <p className="empty">No transactions yet.</p>;

  return (
    <table className="inv-table ledger">
      <thead>
        <tr>
          <th>Time</th>
          <th>Action</th>
          <th>Product</th>
          <th className="num-col">Qty</th>
          <th>Transcript</th>
        </tr>
      </thead>
      <tbody>
        {history.map((t) => (
          <tr key={t.id}>
            <td className="num ledger-time">{timeStr(t.created_at)}</td>
            <td>
              <span className={`pill pill--${t.action}`}>
                {t.action === 'sale' ? 'SALE' : t.action === 'restock' ? 'RESTOCK' : t.action.toUpperCase()}
              </span>
            </td>
            <td className="cap">{t.product}</td>
            <td className="num num-col">{t.quantity} {t.unit}</td>
            <td className="tx-cell" title={t.transcript}>{t.transcript}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
