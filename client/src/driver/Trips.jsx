import { useEffect, useState } from 'react';
import { api, useAction, useApi } from '../api.js';
import Chat from '../shared/Chat.jsx';
import OrderInfo from '../shared/OrderInfo.jsx';
import DelayForm from '../shared/DelayForm.jsx';
import { Loading, Message, Title } from '../ui.jsx';

/** Sends this phone's position while the switch is on and this screen is open. */
function ShareLocation({ orderId }) {
  const [on, setOn] = useState(false);
  const [status, setStatus] = useState('');
  useEffect(() => {
    if (!on) return;
    let last = 0;
    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (Date.now() - last < 10000) return;
        last = Date.now();
        api(`/driver/orders/${orderId}/location`, { json: { lat: coords.latitude, lon: coords.longitude } })
          .then(() => setStatus('Location bheji ja rahi hai.'))
          .catch((e) => setStatus(e.message));
      },
      () => setStatus('Location allow karein.'),
      { enableHighAccuracy: true },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [on, orderId]);
  return (
    <label className="flex flex-wrap items-center gap-gutter-sm font-label text-label-lg">
      <input type="checkbox" checked={on} onChange={(e) => { setOn(e.target.checked); setStatus(''); }} />
      Live location share karein
      {status && <span className="muted">{status}</span>}
    </label>
  );
}

function Trip({ order: o, reload }) {
  const { busy, message, run } = useAction(reload);
  const [code, setCode] = useState('');
  const [chat, setChat] = useState(false);
  const post = (action, json) => api(`/driver/orders/${o.id}/${action}`, json ? { json } : { method: 'POST' });

  const close = (event) => {
    event.preventDefault();
    run(async () => {
      const { status } = await post('close', { code });
      setCode('');
      if (status !== 'delivered') throw new Error(status === 'disputed' ? 'Bohat ghalat codes. Order dispute mein gaya.' : 'Ghalat code.');
    }, 'Delivery confirmed.');
  };

  return (
    <article className="card flex flex-col gap-gutter-sm">
      <h2 className="title">#{o.id} · {o.gallons} gallons · {o.area}</h2>
      <p>{o.name} · <a className="underline" href={`tel:${o.phone}`}>{o.phone}</a><br />{o.address}</p>
      {o.point && <a className="btn-soft self-start" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${o.point[0]}&mlon=${o.point[1]}#map=17/${o.point[0]}/${o.point[1]}`}>Open location</a>}
      <OrderInfo order={{ ...o, driver: null }} />
      {o.status === 'pending' && (
        <>
          {!o.departed_at
            ? <button type="button" className="btn-primary py-gutter-md text-label-lg" disabled={busy} onClick={() => run(() => post('depart'))}>Main nikal gaya</button>
            : <ShareLocation orderId={o.id} />}
          <form onSubmit={close} className="flex gap-gutter-sm">
            <input className="field !w-40 font-mono" inputMode="numeric" maxLength="4" required placeholder="Customer code" value={code} onChange={(e) => setCode(e.target.value)} />
            <button className="btn-primary" disabled={busy}>Delivered</button>
          </form>
          <DelayForm busy={busy} onSend={(body) => run(() => post('delay', body), 'Customer ko naya waqt dikh raha hai.')} />
        </>
      )}
      <button type="button" className="btn-soft self-start" onClick={() => setChat(!chat)}>{chat ? 'Close chat' : 'Chat with customer'}</button>
      {chat && <Chat path={`/driver/orders/${o.id}/messages`} me="driver" />}
      <Message value={message} />
    </article>
  );
}

export default function Trips() {
  const orders = useApi('/driver/orders', 5000);
  return (
    <div className="flex max-w-2xl flex-col gap-gutter-md">
      <Title>Deliveries</Title>
      <Loading state={orders} empty="Abhi koi order assign nahi.">
        {orders.data?.map((o) => <Trip key={o.id} order={o} reload={orders.reload} />)}
      </Loading>
    </div>
  );
}
