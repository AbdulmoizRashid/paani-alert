import { useApi } from '../api.js';
import ComplaintCard from '../shared/ComplaintCard.jsx';
import NewComplaint from '../shared/NewComplaint.jsx';
import { Loading, Title } from '../ui.jsx';

export default function Complaints() {
  const orders = useApi('/driver/orders', 15000);
  const list = useApi('/driver/complaints');
  return (
    <div>
      <Title sub="Apni complaint karein, ya apne baare mein complaint par bayan dein">Complaints</Title>
      <div className="grid items-start gap-gutter-lg lg:grid-cols-2">
        <Loading state={orders} empty="Abhi koi order assign nahi.">
          <NewComplaint orders={orders.data ?? []} path="/driver/complaints" onSent={list.reload} />
        </Loading>
        <section className="flex flex-col gap-gutter-md">
          <Loading state={list} empty="No complaints.">
            {list.data?.map((c) => <ComplaintCard key={c.id} complaint={c} path="/driver/complaints" side="driver" reload={list.reload} />)}
          </Loading>
        </section>
      </div>
    </div>
  );
}
