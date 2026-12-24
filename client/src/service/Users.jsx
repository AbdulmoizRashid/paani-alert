import { useApi } from '../api.js';
import { Loading, Title } from '../ui.jsx';
import Person from './Person.jsx';

export default function Users() {
  const list = useApi('/service/users');
  return (
    <div>
      <Title sub="Details users entered">Users</Title>
      <section className="card">
        <Loading state={list} empty="No users yet.">
          {list.data?.map((u) => <div key={u.id} className="border-b border-light-outline-variant py-gutter-md last:border-0"><Person {...u} /></div>)}
        </Loading>
      </section>
    </div>
  );
}
