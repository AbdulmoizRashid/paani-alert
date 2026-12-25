import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { Icon } from '../ui.jsx';

const HELLO = 'Assalam o alaikum! Main Paani Madadgar hoon. Booking, apne order, shikayat ya barish ke baare mein poochein.';
const IDEAS = ['Container kaise mangwaoon?', 'Mera order kahan hai?', 'Barish mein kya ehtiyat karoon?'];

/** The AI chat helper, floating over the public site and the customer pages. */
export default function Assistant() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const end = useRef(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' }); // must not return: Chrome returns a promise
  }, [messages, busy, open]);

  async function ask(question) {
    if (busy || !question.trim()) return;
    const next = [...messages, { role: 'user', text: question.trim() }];
    setMessages(next);
    setText('');
    setError('');
    setBusy(true);
    try {
      const recent = next.slice(-10).map((m) => ({ role: m.role, text: m.text.slice(0, 1000) }));
      const { reply } = await api('/assistant', { json: { messages: recent } });
      setMessages([...next, { role: 'bot', text: reply }]);
    } catch (e) {
      setMessages(messages); // the question goes back into the box so it can be sent again
      setText(question);
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const bubble = 'max-w-[85%] whitespace-pre-wrap rounded-md px-gutter-md py-gutter-sm text-body-md';
  return (
    <div className="fixed bottom-24 right-4 z-30 flex flex-col items-end gap-gutter-sm print:hidden lg:bottom-6 lg:right-6">
      {open && (
        <section aria-label="Paani Madadgar" className="flex h-[min(32rem,70vh)] w-[min(23rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface shadow-2xl">
          <header className="flex items-center justify-between bg-deep-navy px-gutter-md py-gutter-sm text-light-on-primary">
            <span className="font-headline text-title-lg">Paani Madadgar</span>
            <button type="button" className="btn" onClick={() => setOpen(false)}>Close</button>
          </header>
          <div aria-live="polite" className="flex flex-1 flex-col gap-gutter-sm overflow-y-auto p-gutter-md">
            <p className={`${bubble} self-start bg-light-surface-container-low`}>{HELLO}</p>
            {messages.map((m, i) => (
              <p key={i} className={`${bubble} ${m.role === 'user' ? 'self-end bg-water-blue-container' : 'self-start bg-light-surface-container-low'}`}>{m.text}</p>
            ))}
            {!messages.length && IDEAS.map((idea) => <button key={idea} type="button" className="btn-soft self-start text-left" onClick={() => ask(idea)}>{idea}</button>)}
            {busy && <p className="muted">Soch raha hai…</p>}
            {error && <p role="alert" className="text-label-md text-red-700">{error}</p>}
            <div ref={end} />
          </div>
          <form onSubmit={(e) => { e.preventDefault(); ask(text); }} className="flex gap-gutter-sm border-t border-light-outline-variant p-gutter-sm">
            <input className="field" maxLength="500" placeholder="Sawal likhein" aria-label="Sawal" value={text} onChange={(e) => setText(e.target.value)} />
            <button className="btn-primary" disabled={busy}>Send</button>
          </form>
          <p className="px-gutter-md pb-gutter-sm text-[11px] text-light-on-surface-variant">AI jawab ghalat bhi ho sakta hai. Sawal ek AI service ko jata hai; phone, pata ya code na likhein.</p>
        </section>
      )}
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex items-center gap-gutter-sm rounded-full bg-water-blue px-gutter-lg py-gutter-md font-label text-label-lg text-deep-navy shadow-xl">
        <Icon name="support_agent" />Madadgar
      </button>
    </div>
  );
}
