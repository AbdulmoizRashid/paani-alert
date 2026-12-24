import { useState } from 'react';
import { api, useAction, useApi } from '../api.js';
import { Field, Loading, Message, Title, WarningList } from '../ui.jsx';
import Person from './Person.jsx';

export default function Warnings() {
  const meta = useApi('/meta', 3600000);
  const list = useApi('/service/warnings');
  const { busy, message, run } = useAction(list.reload);
  const [area, setArea] = useState('Gulshan-e-Iqbal');
  const [text, setText] = useState('');

  const add = async (event) => {
    event.preventDefault();
    if (await run(() => api('/service/warnings', { json: { area, message: text } }), 'Alert published to users.')) setText('');
  };

  return (
    <div>
      <Title sub="Last 24 hours">Flood warnings</Title>
      <div className="grid items-start gap-gutter-lg lg:grid-cols-2">
        <section className="card flex flex-col gap-gutter-sm">
          <Loading state={list} empty="No warnings.">
            {list.data && <WarningList items={list.data} actions={(w) => (
              <div className="mt-gutter-sm flex flex-col gap-gutter-sm">
                {w.user && <Person {...w.user} />}
                <div className="flex gap-gutter-sm">
                  {!w.verified && <button type="button" className="btn-primary" disabled={busy} onClick={() => run(() => api(`/service/warnings/${w.id}/verify`, { method: 'POST' }))}>Verify</button>}
                  <button type="button" className="btn-soft" disabled={busy} onClick={() => run(() => api(`/service/warnings/${w.id}`, { method: 'DELETE' }))}>Remove</button>
                </div>
              </div>
            )} />}
          </Loading>
        </section>
        <form onSubmit={add} className="card flex flex-col gap-gutter-md">
          <h2 className="title">Publish an alert</h2>
          <Field label="Area">
            <select className="field" value={area} onChange={(e) => setArea(e.target.value)}>
              {(meta.data?.areas ?? [area]).map((a) => <option key={a}>{a}</option>)}
            </select>
          </Field>
          <Field label="Message"><textarea className="field" rows="3" required minLength="5" maxLength="200" value={text} onChange={(e) => setText(e.target.value)} /></Field>
          <button className="btn-primary" disabled={busy}>Publish</button>
          <Message value={message} />
        </form>
      </div>
    </div>
  );
}
