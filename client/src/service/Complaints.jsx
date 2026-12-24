import { useApi } from '../api.js';
import ComplaintCard from '../shared/ComplaintCard.jsx';
import { Loading, Title } from '../ui.jsx';
import Person from './Person.jsx';

const RANK = { high: 0, medium: 1, normal: 2 };
const overdue = (c) => c.answer_overdue || c.solve_overdue;

export default function Complaints() {
  const list = useApi('/service/complaints');
  const sorted = [...(list.data ?? [])].sort((a, b) =>
    (a.status === 'closed') - (b.status === 'closed') || overdue(b) - overdue(a) || RANK[a.priority] - RANK[b.priority] || a.id - b.id);
  return (
    <div className="flex flex-col gap-gutter-md">
      <Title sub="Overdue and high priority first">Complaints</Title>
      <Loading state={list} empty="No complaints.">
        {sorted.map((c) => (
          <ComplaintCard key={c.id} complaint={c} path="/service/complaints" side="service" reload={list.reload}>
            <p className="muted">From {c.role === 'user' ? 'customer' : 'driver'}:</p>
            <Person {...c.author} />
            {c.order && <p className="muted">{c.order.area} · {c.order.gallons} gal · Driver: {c.order.driver?.name ?? '—'} ({c.order.driver?.vehicle ?? '—'}) · Customer: {c.order.name} {c.order.phone}</p>}
          </ComplaintCard>
        ))}
      </Loading>
    </div>
  );
}
