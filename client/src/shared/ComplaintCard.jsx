import { useState } from 'react';
import { api, useAction } from '../api.js';
import { Message } from '../ui.jsx';
import { when } from './format.js';

const STATUS = { open: 'Open', answered: 'Jawab diya gaya', solved: 'Hal bataya gaya, tasdeeq baqi', closed: 'Band' };
const WHO = { user: 'Customer', driver: 'Driver', service: 'Service team' };

/** path: this side's complaints endpoint. side: "user", "driver" or "service". */
export default function ComplaintCard({ complaint: c, path, side, reload, children }) {
  const { busy, message, run } = useAction(reload);
  const [text, setText] = useState('');
  const file = (which) => `/api/complaints/${c.id}/${which}?key=${c.key}`;

  const send = async (solved) => {
    const action = side === 'service'
      ? () => api(`${path}/${c.id}/reply`, { json: { text, solved } })
      : () => api(`${path}/${c.id}/message`, { json: { text } });
    if (await run(action)) setText('');
  };

  return (
    <article className="card flex flex-col gap-gutter-sm">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <h2 className="font-title text-title-lg text-deep-navy">{c.number} · {c.label} · Order #{c.order_id}</h2>
        <span className={`rounded-full px-gutter-md py-gutter-xs text-label-md ${c.priority === 'high' ? 'bg-status-new-container text-on-status-new-container' : c.priority === 'medium' ? 'bg-amber-container' : 'bg-light-surface-container-low'}`}>{c.priority} · {STATUS[c.status]}</span>
      </div>
      {children}
      {c.note && <p>{c.note}</p>}
      <p className="text-label-md text-light-on-surface-variant">
        Darj: {when(c.created_at)} · Jawab {c.answered_at ? when(c.answered_at) : `${when(c.answer_by)} tak`} · Hal {when(c.solve_by)} tak
      </p>
      {(c.answer_overdue || c.solve_overdue) && <p className="text-label-md font-semibold text-status-new">Target waqt guzar gaya</p>}
      <div className="flex flex-wrap gap-gutter-md">
        {c.has_photo && <img src={file('photo')} alt="Complaint" className="h-32 rounded-sm object-cover" />}
        {c.has_voice && <audio controls preload="none" src={file('voice')} />}
      </div>
      <ol className="border-l-2 border-light-outline-variant pl-gutter-md">
        {c.events.map((e) => (
          <li key={e.id} className="py-gutter-xs text-label-md">
            <span className="text-light-on-surface-variant">{when(e.created_at)} · {WHO[e.role]}</span><br />{e.text}
          </li>
        ))}
      </ol>
      {side !== 'service' && c.mine && c.status === 'solved' && (
        <div className="flex flex-wrap gap-gutter-sm">
          <button type="button" disabled={busy} className="btn border border-status-fixed bg-status-fixed-container" onClick={() => run(() => api(`${path}/${c.id}/verdict`, { json: { solved: true } }))}>Haan, hal ho gaya</button>
          <button type="button" disabled={busy} className="btn border border-light-outline-variant" onClick={() => run(() => api(`${path}/${c.id}/verdict`, { json: { solved: false } }))}>Nahi, abhi masla hai</button>
        </div>
      )}
      {c.status !== 'closed' && (
        <form className="flex flex-wrap gap-gutter-sm" onSubmit={(e) => { e.preventDefault(); send(false); }}>
          <input className="field min-w-[200px] flex-1" required maxLength="300" placeholder={side === 'service' ? 'Jawab likhein' : c.mine ? 'Aur maloomat' : 'Apna bayan likhein'} value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn-soft" disabled={busy}>{side === 'service' ? 'Reply' : 'Send'}</button>
          {side === 'service' && <button type="button" className="btn-primary" disabled={busy || !text.trim()} onClick={() => send(true)}>Mark solved</button>}
        </form>
      )}
      <Message value={message} />
    </article>
  );
}
