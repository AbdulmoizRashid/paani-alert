import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { api, useAction, useApi } from '../api.js';
import Chat from '../shared/Chat.jsx';
import OrderInfo from '../shared/OrderInfo.jsx';
import { Field, Loading, Map, Message, Notice, Title, locate, slotText } from '../ui.jsx';

function OrderCard({ order: o, busy, run }) {
  const [chat, setChat] = useState(false);
  const [comment, setComment] = useState('');
  return (
    <article className="card flex flex-col gap-gutter-sm">
      <h2 className="title">#{o.id} · {o.gallons} gallons · {o.area}</h2>
      <p>{o.address}</p>
      <OrderInfo order={o} />
      {o.status === 'pending' && o.slot && (
        <p className="rounded-md bg-water-blue-container p-gutter-md">Delivery code <b className="font-mono text-mono-lg">{o.code}</b><span className="muted block">Paani aanay ke baad hi driver ko dein.</span></p>
      )}
      <div className="flex flex-wrap gap-gutter-sm">
        <Link to={`/app/complaints?order=${o.id}`} className="btn border border-status-new bg-status-new-container text-on-status-new-container">Masla hai</Link>
        {o.driver && <button type="button" className="btn-soft" onClick={() => setChat(!chat)}>{chat ? 'Close chat' : 'Chat'}</button>}
        {o.slot && <Link to={`/app/receipt/${o.id}`} className="btn-soft">Receipt</Link>}
        {o.status !== 'disputed' && (o.slot || o.status === 'delivered') && (
          <button type="button" disabled={busy} className="btn-soft" onClick={() => run(() => api(`/me/orders/${o.id}/dispute`, { method: 'POST' }))}>Not received or short</button>
        )}
      </div>
      {chat && <Chat path={`/me/orders/${o.id}/messages`} me="user" />}
      {o.status === 'delivered' && (o.rating ? <p>Aap ki rating: {'★'.repeat(o.rating)}</p> : (
        <div className="flex flex-col gap-gutter-sm">
          <input className="field" maxLength="200" placeholder="Raye (optional)" aria-label="Comment" value={comment} onChange={(e) => setComment(e.target.value)} />
          <div className="flex items-center gap-gutter-xs">Rating:
            {[1, 2, 3, 4, 5].map((stars) => <button key={stars} type="button" aria-label={`${stars} stars`} disabled={busy} className="btn-soft" onClick={() => run(() => api(`/me/orders/${o.id}/rating`, { json: { stars, comment } }))}>{stars}★</button>)}
          </div>
        </div>
      ))}
    </article>
  );
}

export default function Order() {
  const { me } = useOutletContext();
  const meta = useApi('/meta', 3600000);
  const [area, setArea] = useState('Gulshan-e-Iqbal');
  const [gallons, setGallons] = useState(2000);
  const [address, setAddress] = useState(me.address);
  const [point, setPoint] = useState(null);
  const [locationError, setLocationError] = useState('');
  const slots = useApi(`/slots?${new URLSearchParams({ area, gallons })}`);
  const orders = useApi('/me/orders', 5000);
  const { busy, message, run } = useAction(() => { slots.reload(); orders.reload(); });

  const book = (slotId) => run(async () => {
    if (!point) throw new Error('Pehle map par apni jagah ka pin lagayein.');
    await api('/me/orders', { json: { area, gallons, address, slot_id: slotId, lat: point[0], lon: point[1] } });
  }, slotId ? 'Booking confirmed. See your delivery code.' : 'Request sent. The service team will give you a time.');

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
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-lg text-deep-navy">Map par pin confirm karein</span>
            <button type="button" className="btn-soft" onClick={() => locate(setPoint, setLocationError)}>Use my location</button>
          </div>
          {locationError && <p className="muted">{locationError}</p>}
          <div className="h-64"><Map point={point} onPick={setPoint} /></div>
          <Field label="Size">
            <select className="field" value={gallons} onChange={(e) => setGallons(Number(e.target.value))}>
              {(meta.data?.gallons ?? [gallons]).map((g) => <option key={g} value={g}>{g} gallons</option>)}
            </select>
          </Field>
          <h2 className="title">Available times</h2>
          {!slots.data && <Notice error={slots.error}>Loading…</Notice>}
          {slots.data?.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-gutter-md rounded-md border border-light-outline-variant p-gutter-md">
              <span><b className="text-deep-navy">{slotText(s)}</b><span className="muted block">{s.provider} · {s.free} left{s.price ? ` · Rs ${s.price.toLocaleString()}` : ''}</span></span>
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
            {orders.data?.map((o) => <OrderCard key={o.id} order={o} busy={busy} run={run} />)}
          </Loading>
        </section>
      </div>
    </div>
  );
}
