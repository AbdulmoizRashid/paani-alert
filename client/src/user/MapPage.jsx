import { useSearchParams } from 'react-router-dom';
import { api, useAction, useApi } from '../api.js';
import { Badge, Loading, Map, Message, STATUS, Title, photoUrl } from '../ui.jsx';

export default function MapPage() {
  const list = useApi('/reports');
  const mine = useApi('/me/reports');
  const [params, setParams] = useSearchParams();
  const { busy, message, run } = useAction(() => { list.reload(); mine.reload(); });
  const reports = [...new globalThis.Map([...(list.data ?? []), ...(mine.data ?? [])].map((r) => [r.id, r])).values()].sort((a, b) => (a.status === 'fixed') - (b.status === 'fixed') || b.urgency - a.urgency);
  const selected = reports.find((r) => r.id === Number(params.get('report'))) ?? reports[0];
  const select = (id) => setParams({ report: id });
  const answer = (value) => run(() => api(`/reports/${selected.id}/${value}`, { method: 'POST' }));

  return (
    <div>
      <Title sub="All problems reported in the city">Reports map</Title>
      <div className="grid items-start gap-gutter-lg lg:grid-cols-3">
        <section className="card flex flex-col gap-gutter-md lg:col-span-2">
          <div className="h-[420px]">
            <Map onSelect={select} markers={reports.map((r) => ({ id: r.id, lat: r.lat, lon: r.lon, color: STATUS[r.status].color, label: `#${r.id} ${r.type}` }))} />
          </div>
          {selected && (
            <div className="flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant p-gutter-lg">
              <div className="flex flex-wrap items-center gap-gutter-md"><h2 className="title">#{selected.id} {selected.type}</h2><Badge status={selected.status} /></div>
              <p>Urgency {selected.urgency}/5 · {selected.reason}</p>
              <div className="grid gap-gutter-md sm:grid-cols-2">
                {selected.has_photo && <img className="h-40 w-full rounded-sm object-cover" alt="Before" src={photoUrl(selected, 'before')} />}
                {selected.has_fix_photo && <img className="h-40 w-full rounded-sm object-cover" alt="After" src={photoUrl(selected, 'after')} />}
              </div>
              {selected.status === 'fix_submitted' && (
                <div className="flex flex-wrap gap-gutter-md">
                  <button type="button" disabled={busy} onClick={() => answer('confirm')} className="btn border border-status-fixed bg-status-fixed-container text-on-status-fixed-container">Yes, it is fixed · Theek ho gaya</button>
                  <button type="button" disabled={busy} onClick={() => answer('reject')} className="btn border border-light-outline-variant">No, still broken</button>
                </div>
              )}
              <Message value={message} />
            </div>
          )}
        </section>
        <section className="card flex flex-col gap-gutter-sm">
          <Loading state={list} empty="No reports yet.">
            {reports.map((r) => (
              <button key={r.id} type="button" onClick={() => select(r.id)} className={`flex items-center justify-between gap-gutter-sm rounded-md border p-gutter-md text-left ${r.id === selected?.id ? 'border-water-blue bg-water-blue-container' : 'border-light-outline-variant'}`}>
                <b className="text-deep-navy">#{r.id} {r.type}</b><Badge status={r.status} />
              </button>
            ))}
          </Loading>
        </section>
      </div>
    </div>
  );
}
