import { useSearchParams } from 'react-router-dom';
import { useApi } from '../api.js';
import ComplaintCard from '../shared/ComplaintCard.jsx';
import NewComplaint from '../shared/NewComplaint.jsx';
import { Loading, Title } from '../ui.jsx';

export default function Complaints() {
  const [params] = useSearchParams();
  const orders = useApi('/me/orders', 15000);
  const list = useApi('/me/complaints');
  return (
    <div>
      <Title sub="Apni booking ka masla 3 qadam mein">Complaints</Title>
      <div className="grid items-start gap-gutter-lg lg:grid-cols-2">
        <Loading state={orders} empty="Complaint booking par hoti hai. Abhi aap ki koi booking nahi.">
          <NewComplaint orders={orders.data ?? []} path="/me/complaints" initialOrder={params.get('order')} onSent={list.reload} />
        </Loading>
        <section className="flex flex-col gap-gutter-md">
          <Loading state={list} empty="No complaints yet.">
            {list.data?.map((c) => <ComplaintCard key={c.id} complaint={c} path="/me/complaints" side="user" reload={list.reload} />)}
          </Loading>
        </section>
      </div>
    </div>
  );
}
