import { api, useAction, useApi } from '../api.js';
import { Badge, Loading, Message, Title, photoUrl } from '../ui.jsx';
import Person from './Person.jsx';

export default function Reports() {
  const list = useApi('/service/reports');
  const { busy, message, run } = useAction(list.reload);
  const sorted = [...(list.data ?? [])].sort((a, b) => (a.status === 'fixed') - (b.status === 'fixed') || b.urgency - a.urgency);
  const upload = (id, file) => file && run(() => {
    const form = new FormData();
    form.append('photo', file);
    return api(`/service/reports/${id}/fix`, { form });
  }, 'After-photo sent. A resident must now confirm the fix.');

  return (
    <div className="flex flex-col gap-gutter-md">
      <Title sub="Reports arrive here automatically with the customer's details">User reports</Title>
      <Message value={message} />
      <Loading state={list} empty="No reports yet.">
        {sorted.map((r) => (
          <article key={r.id} className="card flex flex-wrap items-start gap-gutter-lg">
            {r.has_photo && <img className="h-28 w-36 rounded-sm object-cover" alt="Reported problem" src={photoUrl(r, 'before')} />}
            <div className="min-w-[220px] flex-1">
              <h2 className="font-title text-title-lg text-deep-navy">#{r.id} {r.type} · urgency {r.urgency}/5</h2>
              {r.note && <p>{r.note}</p>}
              <p className="muted">{new Date(r.created_at).toLocaleString()} · <a className="underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lon}#map=17/${r.lat}/${r.lon}`}>Open location</a></p>
              {r.users.length ? r.users.map((u) => <Person key={u.id} {...u} />) : <p className="muted">No customer details (sample or old report).</p>}
            </div>
            <div className="flex flex-col items-end gap-gutter-sm">
              <Badge status={r.status} />
              {r.status === 'new' && <button type="button" className="btn-primary" disabled={busy} onClick={() => run(() => api(`/service/reports/${r.id}/start`, { method: 'POST' }))}>Start work</button>}
              {r.status === 'in_progress' && (
                <label className="btn cursor-pointer border border-water-blue bg-water-blue-container">Upload after-photo
                  <input type="file" accept="image/jpeg,image/png" className="sr-only" onChange={(e) => upload(r.id, e.target.files[0])} />
                </label>
              )}
            </div>
          </article>
        ))}
      </Loading>
    </div>
  );
}
