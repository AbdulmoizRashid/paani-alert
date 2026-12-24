import { Link, useOutletContext } from 'react-router-dom';
import { useApi } from '../api.js';
import { STAGE } from '../shared/format.js';
import { Badge, Icon, Loading, Title, WarningList, slotText } from '../ui.jsx';

export default function Dashboard() {
  const { me } = useOutletContext();
  const reports = useApi('/me/reports');
  const orders = useApi('/me/orders');
  const warnings = useApi('/warnings', 30000);
  const cards = [
    ['/app/report', 'add_a_photo', 'Report a problem', 'Paani, container ya koi aur masla'],
    ['/app/order', 'local_shipping', 'Order a water container', 'Jagah aur waqt chunein'],
    ['/app/warnings', 'thunderstorm', 'Flood warning', 'Dekhein ya khud add karein'],
  ];
  return (
    <div className="flex flex-col gap-gutter-lg">
      <Title sub={me.address}>Assalam-o-alaikum, {me.name}</Title>
      {warnings.data?.length > 0 && <div className="flex flex-col gap-gutter-sm"><WarningList items={warnings.data.slice(0, 2)} /></div>}
      <div className="grid gap-gutter-lg md:grid-cols-3">
        {cards.map(([to, icon, title, text]) => (
          <Link key={to} to={to} className="card hover:border-water-blue">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-md bg-water-blue-container text-deep-navy"><Icon name={icon} className="text-headline-md" /></span>
            <h2 className="mt-gutter-md font-title text-title-lg text-deep-navy">{title}</h2>
            <p className="muted">{text}</p>
          </Link>
        ))}
      </div>
      <div className="grid items-start gap-gutter-lg lg:grid-cols-2">
        <section className="card flex flex-col gap-gutter-sm">
          <h2 className="title">My orders</h2>
          <Loading state={orders} empty="No orders yet.">
            {orders.data?.slice(0, 4).map((o) => (
              <Link key={o.id} to="/app/order" className="border-b border-light-outline-variant py-gutter-sm last:border-0">
                <b className="text-deep-navy">#{o.id} · {o.gallons} gallons</b>
                <span className="muted block">{o.late ? 'Late · ' : ''}{STAGE[o.stage]}{o.status === 'pending' && o.slot ? `: ${slotText(o.slot)}` : ''}</span>
              </Link>
            ))}
          </Loading>
        </section>
        <section className="card flex flex-col gap-gutter-sm">
          <h2 className="title">My reports</h2>
          <Loading state={reports} empty="You have not reported anything yet.">
            {reports.data?.slice(0, 5).map((r) => (
              <Link key={r.id} to={`/app/map?report=${r.id}`} className="flex items-center justify-between gap-gutter-md border-b border-light-outline-variant py-gutter-sm last:border-0">
                <span><b className="text-deep-navy">#{r.id} {r.type}</b><span className="muted block">{r.note}</span></span>
                <Badge status={r.status} />
              </Link>
            ))}
          </Loading>
        </section>
      </div>
    </div>
  );
}
