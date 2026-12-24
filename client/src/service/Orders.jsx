import { useState } from 'react';
import { api, useAction, useApi } from '../api.js';
import { Loading, Message, Title, slotText } from '../ui.jsx';
import Person from './Person.jsx';

export default function Orders() {
  const list = useApi('/service/orders');
  const slots = useApi('/service/slots');
  const { busy, message, run } = useAction(() => { list.reload(); slots.reload(); });
  const [codes, setCodes] = useState({});
  const fitting = (o) => (slots.data ?? []).filter((s) => s.area === o.area && s.gallons === o.gallons && s.free > 0);

  const close = (event, id) => {
    event.preventDefault();
    run(async () => {
      const { status } = await api(`/service/orders/${id}/close`, { json: { code: codes[id] ?? '' } });
      setCodes((c) => ({ ...c, [id]: '' }));
      if (status === 'disputed') throw new Error(`Order #${id}: too many wrong codes. Marked as disputed.`);
      if (status !== 'delivered') throw new Error(`Order #${id}: wrong code.`);
    }, `Order #${id}: delivery confirmed.`);
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <Title sub="Container bookings">Orders</Title>
      <Message value={message} />
      <Loading state={list} empty="No orders yet.">
        {list.data?.map((o) => (
          <article key={o.id} className="card flex flex-wrap items-start justify-between gap-gutter-lg">
            <div className="min-w-[220px] flex-1">
              <h2 className="font-title text-title-lg text-deep-navy">#{o.id} · {o.gallons} gallons · {o.area}</h2>
              <Person name={o.name} phone={o.phone} address={o.address} />
              <p className="muted">{o.status}{o.slot ? ` · ${slotText(o.slot)} · ${o.slot.provider} (${o.slot.provider_phone})` : ' · no time assigned'}</p>
            </div>
            {o.status === 'pending' && !o.slot && o.address && (fitting(o).length ? (
              <select className="field !w-auto" defaultValue="" disabled={busy} onChange={(e) => run(() => api(`/service/orders/${o.id}/assign`, { json: { slot_id: Number(e.target.value) } }), 'Time assigned. The user can see it now.')}>
                <option value="" disabled>Assign a time…</option>
                {fitting(o).map((s) => <option key={s.id} value={s.id}>{slotText(s)} · {s.provider}</option>)}
              </select>
            ) : <p className="muted">Add availability for this area and size.</p>)}
            {o.status === 'pending' && o.slot && (
              <form onSubmit={(e) => close(e, o.id)} className="flex gap-gutter-sm">
                <input className="field !w-36 font-mono" inputMode="numeric" maxLength="4" required placeholder="User's code" value={codes[o.id] ?? ''} onChange={(e) => setCodes({ ...codes, [o.id]: e.target.value })} />
                <button className="btn-primary" disabled={busy}>Delivered</button>
              </form>
            )}
            {o.status === 'disputed' && <button type="button" className="btn-primary" disabled={busy} onClick={() => run(() => api(`/service/orders/${o.id}/reopen`, { method: 'POST' }), 'Order reopened.')}>Send again</button>}
          </article>
        ))}
      </Loading>
    </div>
  );
}
