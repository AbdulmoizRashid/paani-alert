import { useState } from 'react';
import { api, useAction, useApi } from '../api.js';
import { Field, LEVEL, Loading, Map, Message, Title, WarningList } from '../ui.jsx';

export default function Warnings() {
  const meta = useApi('/meta', 3600000);
  const list = useApi('/warnings');
  const flood = useApi('/flood', 900000);
  const { busy, message, run } = useAction(list.reload);
  const [area, setArea] = useState('Gulshan-e-Iqbal');
  const [text, setText] = useState('');
  const level = flood.data?.level && LEVEL[flood.data.level];

  const add = async (event) => {
    event.preventDefault();
    if (await run(() => api('/me/warnings', { json: { area, message: text } }), 'Warning added. The service team will verify it.')) setText('');
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <Title sub="Alerts from the service team and residents (last 24 hours)">Flood warnings</Title>
      {level && <section className={`rounded-lg p-gutter-lg ${level.box}`}><h2 className="font-headline text-headline-md">{level.title}: {flood.data.rain_mm} mm forecast</h2><p>{level.text}</p></section>}
      <div className="grid items-start gap-gutter-lg lg:grid-cols-2">
        <section className="card flex flex-col gap-gutter-sm">
          <Loading state={list} empty="No warnings right now.">{list.data && <WarningList items={list.data} />}</Loading>
        </section>
        <form onSubmit={add} className="card flex flex-col gap-gutter-md">
          <h2 className="title">Add a warning</h2>
          <Field label="Area">
            <select className="field" value={area} onChange={(e) => setArea(e.target.value)}>
              {(meta.data?.areas ?? [area]).map((a) => <option key={a}>{a}</option>)}
            </select>
          </Field>
          <Field label="What is happening?"><textarea className="field" rows="3" required minLength="5" maxLength="200" value={text} onChange={(e) => setText(e.target.value)} /></Field>
          <button className="btn-primary" disabled={busy}>Add warning</button>
          <Message value={message} />
        </form>
      </div>
      <section className="card flex flex-col gap-gutter-sm">
        <h2 className="title">Places that often flood</h2>
        <div className="h-80"><Map markers={(flood.data?.spots ?? []).map((s) => ({ id: s.name, lat: s.lat, lon: s.lon, color: '#F08C2E', label: s.name }))} /></div>
        <p className="muted">Spot locations are approximate. Forecast: Open-Meteo.com (CC BY 4.0).</p>
      </section>
    </div>
  );
}
