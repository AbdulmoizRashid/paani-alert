import { Link } from 'react-router-dom';
import { useApi } from '../api.js';
import { Title } from '../ui.jsx';

export default function Overview() {
  const reports = useApi('/service/reports').data;
  const orders = useApi('/service/orders').data;
  const users = useApi('/service/users').data;
  const warnings = useApi('/service/warnings').data;
  const complaints = useApi('/service/complaints').data;
  const cards = [
    ['/service/reports', 'Open reports', reports?.filter((r) => r.status !== 'fixed').length],
    ['/service/orders', 'Waiting orders', orders?.filter((o) => o.status === 'pending' && !o.slot).length],
    ['/service/orders', 'Confirmed deliveries due', orders?.filter((o) => o.status === 'pending' && o.slot).length],
    ['/service/orders', 'Disputes', orders?.filter((o) => o.status === 'disputed').length],
    ['/service/orders', 'Late deliveries', orders?.filter((o) => o.late).length],
    ['/service/complaints', 'Open complaints', complaints?.filter((c) => c.status !== 'closed').length],
    ['/service/complaints', 'Overdue complaints', complaints?.filter((c) => c.answer_overdue || c.solve_overdue).length],
    ['/service/users', 'Users', users?.length],
    ['/service/warnings', 'Warnings to verify', warnings?.filter((w) => !w.verified).length],
  ];
  return (
    <div>
      <Title>Overview</Title>
      <div className="grid gap-gutter-lg sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([to, label, value]) => (
          <Link key={label} to={to} className="card hover:border-water-blue">
            <p className="muted">{label}</p><p className="font-headline text-display-lg text-deep-navy">{value ?? '…'}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
