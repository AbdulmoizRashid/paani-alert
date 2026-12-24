import { Link, useOutletContext, useParams } from 'react-router-dom';
import { useApi } from '../api.js';
import { when, windowText } from '../shared/format.js';
import { Notice } from '../ui.jsx';

export default function Receipt() {
  const { me } = useOutletContext();
  const { id } = useParams();
  const orders = useApi('/me/orders', 60000);
  const o = orders.data?.find((x) => x.id === Number(id));
  if (!o?.slot) return <Notice error={orders.error}>{orders.data ? 'No receipt for this order.' : 'Loading…'}</Notice>;
  const rows = [
    ['Receipt', `PA-${o.id}`], ['Customer', `${me.name} · ${me.phone}`], ['Address', o.address],
    ['Container', `${o.gallons} gallons`], ['Provider', `${o.slot.provider} · ${o.slot.provider_phone}`],
    ['Driver', o.driver ? `${o.driver.name} · ${o.driver.vehicle}` : '—'], ['Booked', when(o.created_at)],
    ['Delivery window', windowText(o.slot)], ['Delivered', when(o.delivered_at)],
    ['Agreed price', o.price ? `Rs ${o.price.toLocaleString()}` : 'Not set'],
  ];
  return (
    <section className="card mx-auto max-w-xl">
      <h1 className="title mb-gutter-md">Paani Alert receipt</h1>
      <dl>{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-gutter-md border-b border-light-outline-variant py-gutter-sm"><dt className="muted">{k}</dt><dd className="text-right">{v}</dd></div>)}</dl>
      <p className="muted mt-gutter-md">Shows the agreed price. It is not proof of payment. Zyada paise maange jayein to complaint karein.</p>
      <div className="mt-gutter-md flex gap-gutter-sm print:hidden">
        <button type="button" className="btn-primary" onClick={() => window.print()}>Print / Save PDF</button>
        <Link to="/app/order" className="btn-soft">Back</Link>
      </div>
    </section>
  );
}
