import { Icon, Map, Notice } from '../ui.jsx';
import { STAGE, when, windowText } from './format.js';

/** Timeline, delay, driver and live location of one order. Used by all three sides. */
export default function OrderInfo({ order }) {
  const steps = [
    ['Booking', when(order.created_at), true],
    ['Confirmed', when(order.confirmed_at), order.confirmed_at],
    ['Delivery ka andaza', order.slot ? windowText(order.slot) : '—', order.slot],
    ['Driver nikla', when(order.departed_at), order.departed_at],
    ['Delivery mukammal', when(order.delivered_at), order.delivered_at],
  ];
  return (
    <div className="flex flex-col gap-gutter-sm">
      <p className="font-label text-label-lg text-deep-navy">{STAGE[order.stage]}{order.price ? ` · Rs ${order.price.toLocaleString()}` : ''}</p>
      {order.late && <Notice error="Der ho gayi hai: delivery ka waqt guzar chuka hai." />}
      {order.new_eta && <p className="rounded-md bg-amber-container p-gutter-md text-on-amber-container"><b>Naya waqt:</b> {when(order.new_eta)} · Wajah: {order.delay_reason}</p>}
      <ol className="flex flex-col gap-gutter-xs">
        {steps.map(([label, value, done]) => (
          <li key={label} className="flex items-center gap-gutter-sm text-label-md">
            <Icon name={done ? 'check_circle' : 'radio_button_unchecked'} className={done ? 'text-status-fixed' : 'text-light-outline'} />
            <span className="w-32 shrink-0 text-light-on-surface-variant">{label}</span><span>{value}</span>
          </li>
        ))}
      </ol>
      {order.driver && (
        <p className="flex flex-wrap items-center gap-gutter-sm">
          <Icon name="local_shipping" />{order.driver.name} · {order.driver.vehicle}
          <a className="btn-soft" href={`tel:${order.driver.phone}`}>Call</a>
        </p>
      )}
      {order.stage === 'on_the_way' && (order.driver_location ? (
        <>
          <p className="font-label text-label-lg">{order.eta_minutes ? `Taqreeban ${order.eta_minutes} minute (andaza)` : 'Live location'} · updated {when(order.driver_location.at)}</p>
          <div className="h-64">
            <Map point={order.point} zoom={13} markers={[{ id: 'driver', lat: order.driver_location.point[0], lon: order.driver_location.point[1], color: '#D64545', label: 'Tanker' }]} />
          </div>
        </>
      ) : <Notice>Driver raaste mein hai. Location abhi nahi mil rahi.</Notice>)}
    </div>
  );
}
