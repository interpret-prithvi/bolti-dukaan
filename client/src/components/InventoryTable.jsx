import { useRef, useEffect } from 'react';

const STATUS = {
  empty:    { label: 'Empty',     cls: 'status--empty'    },
  critical: { label: 'Critical',  cls: 'status--critical' },
  low:      { label: 'Low',       cls: 'status--low'      },
  good:     { label: 'Good',      cls: 'status--good'     },
  high:     { label: 'High',      cls: 'status--high'     },
  full:     { label: 'Full',      cls: 'status--full'     },
};

function ShelfBar({ pct, status }) {
  const barCls = {
    empty:    'bar--empty',
    critical: 'bar--critical',
    low:      'bar--low',
    good:     'bar--good',
    high:     'bar--high',
    full:     'bar--full',
  }[status] ?? 'bar--good';

  return (
    <div className="shelf-bar-wrap" title={`${pct}% of capacity`}>
      <div className={`shelf-bar ${barCls}`} style={{ width: `${Math.min(100, pct)}%` }} />
      <span className="shelf-pct num">{pct}%</span>
    </div>
  );
}

export default function InventoryTable({ items, updatedId }) {
  const rowRefs = useRef({});

  useEffect(() => {
    if (!updatedId) return;
    const el = rowRefs.current[updatedId];
    if (!el) return;
    el.classList.remove('row-flash');
    void el.offsetWidth;
    el.classList.add('row-flash');
  }, [updatedId, items]);

  if (!items.length) return <p className="empty">No inventory data.</p>;

  return (
    <div className="inv-wrap">
      {items.map((item) => {
        const pct     = item.capacity > 0 ? Math.round((item.stock / item.capacity) * 100) : 0;
        const needed  = Math.max(0, (item.capacity ?? 0) - item.stock);
        const status  = item.status ?? (
          pct === 0 ? 'empty' :
          pct <= 20 ? 'critical' :
          pct <= 50 ? 'low' :
          pct <= 80 ? 'good' :
          pct < 100 ? 'high' : 'full'
        );
        const suggestion = item.suggestion ?? (
          needed > 0
            ? `Restock ${needed} ${item.unit} to fill shelf.`
            : 'Shelf full.'
        );
        const meta = STATUS[status] ?? STATUS.good;

        return (
          <div
            key={item.id}
            className={`inv-card ${meta.cls}`}
            ref={(el) => { rowRefs.current[item.id] = el; }}
          >
            {/* top row */}
            <div className="inv-card-top">
              <div className="inv-card-name">
                <span className="inv-name cap">{item.name}</span>
                <span className={`inv-status-badge ${meta.cls}`}>{meta.label}</span>
              </div>
              <div className="inv-card-nums">
                <span className="inv-stock num">{item.stock}</span>
                <span className="inv-sep">/</span>
                <span className="inv-cap num">{item.capacity ?? '—'}</span>
                <span className="inv-unit">{item.unit}</span>
              </div>
            </div>

            {/* shelf bar */}
            <ShelfBar pct={pct} status={status} />

            {/* AI suggestion */}
            <div className={`inv-suggestion ${meta.cls}`}>
              <span className="suggestion-icon">🤖</span>
              <span className="suggestion-text">{suggestion}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
