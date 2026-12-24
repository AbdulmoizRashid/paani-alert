import { useState } from 'react';
import { api, useAction, useApi } from '../api.js';
import { Message, Notice } from '../ui.jsx';
import { when } from './format.js';

const WHO = { user: 'Customer', driver: 'Driver' };

/** path: the messages endpoint for this side. Without "me" it is read only (service team). */
export default function Chat({ path, me }) {
  const list = useApi(path, 4000);
  const { busy, message, run } = useAction(list.reload);
  const [text, setText] = useState('');
  const send = async (event) => {
    event.preventDefault();
    if (await run(() => api(path, { json: { text } }))) setText('');
  };
  return (
    <div className="flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant p-gutter-md">
      <div className="flex max-h-56 flex-col gap-gutter-xs overflow-y-auto">
        {list.data?.length === 0 && <Notice>No messages yet.</Notice>}
        {list.data?.map((m) => (
          <p key={m.id} className={`max-w-[85%] rounded-md px-gutter-md py-gutter-xs ${m.role === me ? 'self-end bg-water-blue-container' : 'self-start bg-light-surface-container-low'}`}>
            <span className="block text-[11px] text-light-on-surface-variant">{WHO[m.role]} · {when(m.created_at)}</span>{m.text}
          </p>
        ))}
      </div>
      {me && (
        <form onSubmit={send} className="flex gap-gutter-sm">
          <input className="field" required maxLength="300" placeholder="Message likhein" aria-label="Message" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn-primary" disabled={busy}>Send</button>
        </form>
      )}
      <Message value={message} />
    </div>
  );
}
