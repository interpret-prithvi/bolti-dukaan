const STEPS = [
  {
    step: '01',
    icon: '🏪',
    heading: 'The problem',
    body: 'A kirana shop handles 300+ transactions a day. Logging stock by hand during rush hour causes errors, missed sales, and shelves running empty without warning.',
  },
  {
    step: '02',
    icon: '🎙',
    heading: 'Tap & speak',
    body: 'Tap the mic button, say what happened in Hindi, English, or Hinglish — "bhai paanch chawal de do" or "Sold 5 rice" — then tap again to stop.',
  },
  {
    step: '03',
    icon: '🧠',
    heading: 'AI understands',
    body: 'Gnani STT turns your voice into text. Gemini reads it with live stock context and extracts the exact action, product, and quantity — even from casual speech.',
  },
  {
    step: '04',
    icon: '📊',
    heading: 'Shelf intelligence',
    body: 'Stock updates instantly. Each item shows how full its shelf is, how much to restock, and a colour-coded status — so you know what to order before your customer asks.',
  },
];

export default function HowItWorks() {
  return (
    <div className="how-wrap">
      <p className="how-title">How it works</p>
      <div className="how-it-works">
        {STEPS.map((item) => (
          <div key={item.step} className="how-card">
            <div className="how-left">
              <span className="how-step">{item.step}</span>
              <span className="how-icon">{item.icon}</span>
            </div>
            <div className="how-body">
              <p className="how-heading">{item.heading}</p>
              <p className="how-text">{item.body}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
