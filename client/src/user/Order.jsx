import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api, useAction, useApi } from '../api.js';
import { Field, Loading, Message, Notice, Title, slotText } from '../ui.jsx';

export default function Order() {
  const { me } = useOutletContext();
  const meta = useApi('/meta', 3600000);
  const [area, setArea] = useState('Gulshan-e-Iqbal');
  const [gallons, setGallons] = useState(2000);
  const [address, setAddress] = useState(me.address);
  const slots = useApi(`/slots?${new URLSearchParams({ area, gallons })}`);
  const orders = useApi('/me/orders');
  const { busy, message, run } = useAction(() => { slots.reload(); orders.reload(); });

  const book = (slotId) => run(
    () => api('/me/orders', { json: { area, gallons, address, slot_id: slotId } }),
    slotId ? 'Booking confirmed. See your delivery code below.' : 'Request sent. The service team will give you a time.',
  );

  return (
    <div>
      <Title sub="Container kahan aur kab chahiye">Order a water container</Title>
      <div className="grid items-start gap-gutter-lg lg:grid-cols-2">
        <section className="card flex flex-col gap-gutter-md">
          <Field label="Area / Ilaqa">
            <select className="field" value={area} onChange={(e) => setArea(e.target.value)}>
              {(meta.data?.areas ?? [area]).map((a) => <option key={a}>{a}</option>)}
            </select>
          </Field>
          <Field label="Exact place / Poora pata">
            <textarea className="field" rows="2" minLength="5" maxLength="200" value={address} onChange={(e) => setAddress(e.target.value)} />
          </Field>
          <Field label="Size">
            <select className="field" value={gallons} onChange={(e) => setGallons(Number(e.target.value))}>
              {(meta.data?.gallons ?? [gallons]).map((g) => <option key={g} value={g}>{g} gallons</option>)}
            </select>
          </Field>
          <h2 className="title">Available times</h2>
          {!slots.data && <Notice error={slots.error}>Loading…</Notice>}
          {slots.data?.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-gutter-md rounded-md border border-light-outline-variant p-gutter-md">
              <span><b className="text-deep-navy">{slotText(s)}</b><span className="muted block">{s.provider} · {s.free} left</span></span>
              <button type="button" className="btn-primary" disabled={busy} onClick={() => book(s.id)}>Book</button>
            </div>
          ))}
          {slots.data?.length === 0 && (
            <>
              <Notice>No container is available for this area and size right now.</Notice>
              <button type="button" className="btn-soft" disabled={busy} onClick={() => book(null)}>Send request anyway</button>
            </>
          )}
          <Message value={message} />
        </section>
        <section className="flex flex-col gap-gutter-md">
          <Loading state={orders} empty="You have no orders yet.">
            {orders.data?.map((o) => (
              <article key={o.id} className="card flex flex-col gap-gutter-sm">
                <h2 className="title">#{o.id} · {o.gallons} gallons · {o.area}</h2>
                <p>{o.address}</p>
                {o.status === 'delivered' && <Notice>Delivered.</Notice>}
                {o.status === 'disputed' && <Notice error="Disputed. The service team will check it." />}
                {o.status === 'pending' && (o.slot ? (
                  <p className="rounded-md bg-status-fixed-container p-gutter-md text-on-status-fixed-container">
                    <b>Confirmed:</b> {slotText(o.slot)} · {o.slot.provider} ({o.slot.provider_phone})
                  </p>
                ) : <Notice>Waiting for availability.</Notice>)}
                {o.status === 'pending' && o.slot && (
                  <p className="rounded-md bg-water-blue-container p-gutter-md">Delivery code <b className="font-mono text-mono-lg">{o.code}</b><span className="muted block">Paani aanay ke baad hi driver ko dein.</span></p>
                )}
                {o.status !== 'disputed' && (o.slot || o.status === 'delivered') && (
                  <button type="button" disabled={busy} className="btn self-end border border-status-new bg-status-new-container text-on-status-new-container" onClick={() => run(() => api(`/me/orders/${o.id}/dispute`, { method: 'POST' }))}>Not received or short</button>
                )}
              </article>
            ))}
          </Loading>
        </section>
      </div>
    </div>
  );
}
