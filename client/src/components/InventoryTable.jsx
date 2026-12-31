import { useRef, useEffect } from 'react';

const LOW = 10;

// flash a row when its id appears in updatedIds
function StockBar({ stock, max = 60 }) {
  const pct = Math.min(100, Math.round((stock / max) * 100));
  const cls  = stock <= LOW ? 'bar--low' : stock <= 20 ? 'bar--mid' : 'bar--ok';
  return (
    <div className="stock-bar-wrap" title={`${pct}% of capacity`}>
      <div className={`stock-bar ${cls}`} style={{ width: `${pct}%` }} />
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
    // force reflow so animation restarts
    void el.offsetWidth;
    el.classList.add('row-flash');
  }, [updatedId, items]);

  if (!items.length) return <p className="empty">No inventory data.</p>;

  return (
    <table className="inv-table">
      <thead>
        <tr>
          <th>Product</th>
          <th className="num-col">Stock</th>
          <th>Unit</th>
          <th className="bar-col">Level</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr
            key={item.id}
            ref={(el) => { rowRefs.current[item.id] = el; }}
            className={item.stock <= LOW ? 'row-low' : ''}
          >
            <td className="cap">{item.name}</td>
            <td className="num num-col">{item.stock}</td>
            <td>{item.unit}</td>
            <td className="bar-col"><StockBar stock={item.stock} /></td>
            <td>
              {item.stock <= LOW
                ? <span className="badge badge--low">Low</span>
                : <span className="badge badge--ok">OK</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
