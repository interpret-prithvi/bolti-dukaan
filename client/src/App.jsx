import { useEffect, useState, useCallback, useRef } from 'react';
import { fetchInventory, fetchTransactions, sendTextCommand, sendAudioCommand } from './api';
import { useSpeech } from './hooks/useSpeech';
import InventoryTable    from './components/InventoryTable';
import TransactionHistory from './components/TransactionHistory';
import CommandPanel      from './components/CommandPanel';
import ResultCard        from './components/ResultCard';
import './App.css';

const SERVER = 'localhost:5001';

export default function App() {
  const [inventory,  setInventory]  = useState([]);
  const [history,    setHistory]    = useState([]);
  const [result,     setResult]     = useState(null);
  const [loading,    setLoading]    = useState(false);
  const [tab,        setTab]        = useState('inventory');
  const [model,      setModel]      = useState('—');
  const [updatedId,  setUpdatedId]  = useState(null);
  const { speak, muted, toggleMute } = useSpeech();
  const lastMsgRef = useRef('');

  const loadInventory = useCallback(async () => {
    try { setInventory(await fetchInventory()); } catch (_) {}
  }, []);

  const loadHistory = useCallback(async () => {
    try { setHistory(await fetchTransactions()); } catch (_) {}
  }, []);

  useEffect(() => { loadInventory(); loadHistory(); }, [loadInventory, loadHistory]);

  async function handleCommand({ type, value, filename }) {
    setLoading(true);
    setResult(null);
    try {
      const res = type === 'audio'
        ? await sendAudioCommand(value, filename)
        : await sendTextCommand(value);

      setResult(res);
      lastMsgRef.current = res.message ?? '';
      if (res.message) speak(res.message);
      if (res.sttMeta?.model) setModel(res.sttMeta.model);

      // find which product row changed so we can flash it
      if (res.command?.product && res.inventory) {
        const hit = res.inventory.find((p) => p.name === res.command.product);
        if (hit) setUpdatedId(hit.id);
      }

      if (res.inventory) setInventory(res.inventory);
      else loadInventory();

      if (res.history) setHistory(res.history);
      else loadHistory();
    } catch (err) {
      setResult({ error: err.message });
    } finally {
      setLoading(false);
    }
  }

  function replayLast() {
    if (lastMsgRef.current) speak(lastMsgRef.current);
  }

  return (
    <div className="app">
      {/* ── top bar ── */}
      <header className="topbar">
        <div className="topbar-brand">
          <span className="brand-icon">🛒</span>
          <span className="brand-name">Bolti Dukaan</span>
          <span className="brand-sub">Voice Inventory</span>
        </div>

        <div className="topbar-meta">
          <span className="server-pill num">{SERVER}</span>
          <span className="model-pill">{model}</span>
        </div>

        <button
          className={`mute-toggle${muted ? ' mute-toggle--off' : ''}`}
          onClick={toggleMute}
          title={muted ? 'Unmute' : 'Mute'}
        >
          {muted ? '🔇' : '🔊'}
        </button>
      </header>

      {/* ── body ── */}
      <main className="body">
        {/* left: command + receipt */}
        <section className="col col-cmd">
          <div className="card">
            <p className="card-heading">Give a command</p>
            <CommandPanel onResult={handleCommand} loading={loading} />
          </div>

          {loading && (
            <div className="processing">
              <span className="spin" />
              <span>Processing…</span>
            </div>
          )}

          <ResultCard result={result} onReplay={replayLast} />
        </section>

        {/* right: inventory / history */}
        <section className="col col-data">
          <div className="card">
            <div className="tab-bar">
              <button
                className={`tab${tab === 'inventory' ? ' tab--active' : ''}`}
                onClick={() => setTab('inventory')}
              >
                Inventory
              </button>
              <button
                className={`tab${tab === 'history' ? ' tab--active' : ''}`}
                onClick={() => setTab('history')}
              >
                History
              </button>
              <button
                className="refresh"
                onClick={() => { loadInventory(); loadHistory(); }}
                title="Refresh"
              >
                ↻
              </button>
            </div>

            {tab === 'inventory'
              ? <InventoryTable items={inventory} updatedId={updatedId} />
              : <TransactionHistory history={history} />}
          </div>
        </section>
      </main>
    </div>
  );
}
