import { useState } from 'react';

export default function DelayForm({ busy, onSend }) {
  const [time, setTime] = useState('');
  const [reason, setReason] = useState('');
  return (
    <details>
      <summary className="cursor-pointer font-label text-label-md text-light-secondary">Der ho rahi hai? Naya waqt dein</summary>
      <form className="mt-gutter-sm flex flex-wrap gap-gutter-sm" onSubmit={(e) => { e.preventDefault(); onSend({ new_eta: time, reason }); }}>
        <input type="datetime-local" className="field !w-auto" required aria-label="New time" value={time} onChange={(e) => setTime(e.target.value)} />
        <input className="field min-w-[180px] flex-1" required minLength="3" maxLength="200" placeholder="Wajah" value={reason} onChange={(e) => setReason(e.target.value)} />
        <button className="btn-soft" disabled={busy}>Send</button>
      </form>
    </details>
  );
}
