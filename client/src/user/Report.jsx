import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useAction, useApi } from '../api.js';
import { Field, Icon, Map, Message, Title, locate } from '../ui.jsx';

export default function Report() {
  const meta = useApi('/meta', 3600000);
  const { busy, message, run } = useAction();
  const [kind, setKind] = useState('No water supply');
  const [photo, setPhoto] = useState(null);
  const [note, setNote] = useState('');
  const [point, setPoint] = useState(null);
  const [locationError, setLocationError] = useState('');
  const [result, setResult] = useState(null);

  const send = (event) => {
    event.preventDefault();
    run(async () => {
      if (!point) throw new Error('Pin the location on the map.');
      if (!photo && !note.trim()) throw new Error('Add a photo or describe the problem.');
      const form = new FormData();
      Object.entries({ kind, note, lat: point[0], lon: point[1] }).forEach(([k, v]) => form.append(k, v));
      if (photo) form.append('photo', photo);
      setResult(await api('/reports', { form }));
    });
  };

  if (result) {
    const { report, merged } = result;
    return (
      <section className="card mx-auto flex max-w-xl flex-col gap-gutter-md text-center">
        <Icon name="check_circle" className="mx-auto text-display-lg text-status-fixed" />
        <h2 className="title">{merged ? `Already reported as #${report.id}. You were added to it.` : `Report #${report.id} sent to the service team.`}</h2>
        <p>Urgency {report.urgency}/5 · {report.reason}</p>
        <div className="flex justify-center gap-gutter-md">
          <Link to="/app" className="btn-primary">My dashboard</Link>
          <button type="button" className="btn-soft" onClick={() => { setResult(null); setPhoto(null); setNote(''); setPoint(null); }}>Report another</button>
        </div>
      </section>
    );
  }

  return (
    <div>
      <Title sub="Your name, phone and address are sent with the report.">Report a problem</Title>
      <form onSubmit={send} className="grid items-start gap-gutter-lg lg:grid-cols-2">
        <section className="card flex flex-col gap-gutter-lg">
          <Field label="1. Problem / Masla">
            <select className="field" value={kind} onChange={(e) => setKind(e.target.value)}>
              {(meta.data?.report_types ?? [kind]).map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="2. Details / Tafseel">
            <textarea className="field" rows="3" maxLength="200" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Kya masla hai?" />
          </Field>
          <Field label="3. Photo (optional if you wrote details)">
            <input type="file" accept="image/jpeg,image/png" onChange={(e) => setPhoto(e.target.files[0] ?? null)} />
          </Field>
          <Message value={message} />
          <button className="btn-primary py-gutter-md text-label-lg" disabled={busy}>{busy ? 'Sending…' : 'Send report · Shikayat bhejein'}</button>
        </section>
        <section className="card flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <h2 className="font-title text-title-lg text-deep-navy">4. Pin the location</h2>
            <button type="button" className="btn-soft" onClick={() => locate(setPoint, setLocationError)}>Use my location</button>
          </div>
          {locationError && <p className="muted">{locationError}</p>}
          <div className="h-[420px]"><Map point={point} onPick={setPoint} /></div>
          <p className="muted">{point ? `Selected: ${point[0].toFixed(5)}, ${point[1].toFixed(5)}` : 'Click the map to place the pin.'}</p>
        </section>
      </form>
    </div>
  );
}
