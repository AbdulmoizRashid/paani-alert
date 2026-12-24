import { useState } from 'react';
import { api, useAction, useApi } from '../api.js';
import Chat from '../shared/Chat.jsx';
import DelayForm from '../shared/DelayForm.jsx';
import OrderInfo from '../shared/OrderInfo.jsx';
import { Loading, Message, Title, slotText } from '../ui.jsx';
import Person from './Person.jsx';

export default function Orders() {
  const list = useApi('/service/orders');
  const slots = useApi('/service/slots');
  const drivers = useApi('/service/drivers', 15000);
  const { busy, message, run } = useAction(() => { list.reload(); slots.reload(); });
  const [codes, setCodes] = useState({});
  const [chat, setChat] = useState(null);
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
          <article key={o.id} className="card grid gap-gutter-lg lg:grid-cols-2">
            <div className="flex flex-col gap-gutter-sm">
              <h2 className="font-title text-title-lg text-deep-navy">#{o.id} · {o.gallons} gallons · {o.area}</h2>
              <Person name={o.name} phone={o.phone} address={o.address} />
              {o.slot && <p className="muted">{o.slot.provider} ({o.slot.provider_phone})</p>}
              {o.status === 'pending' && !o.slot && o.address && (fitting(o).length ? (
                <select className="field" defaultValue="" disabled={busy} aria-label="Assign a time" onChange={(e) => run(() => api(`/service/orders/${o.id}/assign`, { json: { slot_id: Number(e.target.value) } }), 'Time assigned.')}>
                  <option value="" disabled>Assign a time…</option>
                  {fitting(o).map((s) => <option key={s.id} value={s.id}>{slotText(s)} · {s.provider}</option>)}
                </select>
              ) : <p className="muted">Add availability for this area and size.</p>)}
              {o.status === 'pending' && o.slot && (
                <>
                  <select className="field" value={o.driver?.id ?? ''} disabled={busy} aria-label="Driver" onChange={(e) => run(() => api(`/service/orders/${o.id}/driver`, { json: { driver_id: Number(e.target.value) } }), 'Driver assigned.')}>
                    <option value="" disabled>Assign a driver…</option>
                    {drivers.data?.filter((d) => d.provider_id === o.slot.provider_id).map((d) => <option key={d.id} value={d.id}>{d.name} · {d.vehicle}</option>)}
                  </select>
                  <form onSubmit={(e) => close(e, o.id)} className="flex gap-gutter-sm">
                    <input className="field !w-36 font-mono" inputMode="numeric" maxLength="4" required placeholder="User's code" value={codes[o.id] ?? ''} onChange={(e) => setCodes({ ...codes, [o.id]: e.target.value })} />
                    <button className="btn-primary" disabled={busy}>Delivered</button>
                  </form>
                  <DelayForm busy={busy} onSend={(body) => run(() => api(`/service/orders/${o.id}/delay`, { json: body }), 'New time sent to the customer.')} />
                </>
              )}
              {o.status === 'disputed' && <button type="button" className="btn-primary" disabled={busy} onClick={() => run(() => api(`/service/orders/${o.id}/reopen`, { method: 'POST' }), 'Order reopened.')}>Send again</button>}
              {o.driver && <button type="button" className="btn-soft self-start" onClick={() => setChat(chat === o.id ? null : o.id)}>{chat === o.id ? 'Close chat' : 'View chat'}</button>}
              {chat === o.id && <Chat path={`/service/orders/${o.id}/messages`} />}
              {o.rating && <p>Customer rating: {'★'.repeat(o.rating)}</p>}
            </div>
            <OrderInfo order={o} />
          </article>
        ))}
      </Loading>
    </div>
  );
}
