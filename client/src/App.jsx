import { useEffect, useState, useCallback, useRef } from 'react';
import { fetchInventory, fetchTransactions, fetchSuggestions, sendTextCommand, sendAudioCommand } from './api';
import { useSpeech } from './hooks/useSpeech';
import InventoryTable     from './components/InventoryTable';
import TransactionHistory from './components/TransactionHistory';
import CommandPanel       from './components/CommandPanel';
import ResultCard         from './components/ResultCard';
import './App.css';

const SERVER = 'localhost:5001';

// Play base64 mp3 from OpenAI TTS
function playAudioBase64(base64) {
  const binary = atob(base64);
  const bytes  = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: 'audio/mp3' });
  const url  = URL.createObjectURL(blob);
  const audio = new Audio(url);
  audio.onended = () => URL.revokeObjectURL(url);
  audio.play();
  return audio;
}

export default function App() {
  const [inventory,  setInventory]  = useState([]);
  const [history,    setHistory]    = useState([]);
  const [result,     setResult]     = useState(null);
  const [loading,    setLoading]    = useState(false);
  const [tab,        setTab]        = useState('inventory');
  const [muted,      setMuted]      = useState(false);
  const [updatedId,  setUpdatedId]  = useState(null);
  const { speak, toggleMute: toggleBrowserMute } = useSpeech();
  const lastResultRef = useRef(null);
  const audioRef      = useRef(null);

  const loadInventory = useCallback(async () => {
    try {
      const data = await fetchSuggestions();   // enriched with status + suggestion
      setInventory(data);
    } catch (_) {
      try { setInventory(await fetchInventory()); } catch (__) {}
    }
  }, []);

  const loadHistory = useCallback(async () => {
    try { setHistory(await fetchTransactions()); } catch (_) {}
  }, []);

  useEffect(() => { loadInventory(); loadHistory(); }, [loadInventory, loadHistory]);

  function playResponse(res) {
    if (muted) return;
    if (res.audio) {
      // OpenAI TTS — natural voice
      if (audioRef.current) audioRef.current.pause();
      audioRef.current = playAudioBase64(res.audio);
    } else if (res.message) {
      // fallback to browser TTS
      speak(res.message);
    }
  }

  async function handleCommand({ type, value, filename }) {
    setLoading(true);
    setResult(null);
    try {
      const res = type === 'audio'
        ? await sendAudioCommand(value, filename)
        : await sendTextCommand(value);

      setResult(res);
      lastResultRef.current = res;

      playResponse(res);

      if (res.sttMeta?.model) setModel(res.sttMeta.model);
      else setModel('whisper-1');

      if (res.command?.product && res.inventory) {
        const hit = res.inventory.find((p) => p.name === res.command.product);
        if (hit) setUpdatedId(hit.id);
      }

      if (res.inventory) {
        // re-fetch suggestions (enriched) instead of using raw inventory from response
        try {
          setInventory(await fetchSuggestions());
        } catch {
          setInventory(res.inventory);
        }
      } else loadInventory();

      if (res.history) setHistory(res.history);
      else loadHistory();

    } catch (err) {
      setResult({ error: err.message });
    } finally {
      setLoading(false);
    }
  }

  function replayLast() {
    if (lastResultRef.current) playResponse(lastResultRef.current);
  }

  function toggleMute() {
    if (!muted && audioRef.current) audioRef.current.pause();
    toggleBrowserMute();
    setMuted((m) => !m);
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-brand">
          <span className="brand-icon">🛒</span>
          <span className="brand-name">Bolti Dukaan</span>
          <span className="brand-sub">Voice Inventory</span>
        </div>
        <div className="topbar-meta">
          <span className="server-pill num">{SERVER}</span>
          <span className="model-pill">gnani · gemini</span>
        </div>
        <button
          className={`mute-toggle${muted ? ' mute-toggle--off' : ''}`}
          onClick={toggleMute}
          title={muted ? 'Unmute' : 'Mute'}
        >
          {muted ? '🔇' : '🔊'}
        </button>
      </header>

      <main className="body">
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
              <button className="refresh" onClick={() => { loadInventory(); loadHistory(); }} title="Refresh">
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
