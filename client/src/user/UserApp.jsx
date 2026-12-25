import { Navigate } from 'react-router-dom';
import { api, useAction, useApi } from '../api.js';
import { authClient } from '../auth.js';
import ProfileForm from './ProfileForm.jsx';
import Shell from '../Shell.jsx';
import Assistant from '../shared/Assistant.jsx';
import { Icon, LEVEL, Message, Notice } from '../ui.jsx';

const LINKS = [
  ['/app', 'dashboard', 'Dashboard', 'Mera page'],
  ['/app/report', 'add_a_photo', 'Report a problem', 'Masla batayein'],
  ['/app/order', 'local_shipping', 'Order container', 'Container mangwayein'],
  ['/app/complaints', 'support_agent', 'Complaints', 'Shikayat'],
  ['/app/warnings', 'thunderstorm', 'Flood warnings', 'Barish alert'],
  ['/app/map', 'map', 'Map', 'Naqsha'],
  ['/app/profile', 'person', 'My details', 'Meri maloomat'],
];

function Signed({ logout, suggestedName }) {
  const me = useApi('/me', 60000);
  const flood = useApi('/flood', 900000);
  const { busy, message, run } = useAction(me.reload);
  if (me.status === 409) {
    return (
      <div className="mx-auto max-w-md p-gutter-md">
        <section className="card flex flex-col gap-gutter-md">
          <h1 className="title">Apni maloomat mukammal karein</h1>
          <ProfileForm initial={{ name: suggestedName }} button="Save" busy={busy} onSave={({ name, address, phone }) => run(() => api('/users', { json: { name, address, phone } }))} />
          <Message value={message} />
          <button type="button" className="btn-soft" onClick={logout}>Log out</button>
        </section>
      </div>
    );
  }
  if (!me.data) return <div className="p-gutter-xl"><Notice error={me.error}>Loading…</Notice></div>;
  return (
    <>
    <Assistant />
    <Shell
      subtitle="Karachi Civic Water"
      links={LINKS}
      context={{ me: me.data, reloadMe: me.reload }}
      header={
        <>
          <span className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-deep-navy"><Icon name="person" />{me.data.name}</span>
          <button type="button" className="btn-soft order-last" onClick={logout}>Log out</button>
          {flood.data?.level && (
            <span className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-md py-gutter-xs font-label text-label-md ${LEVEL[flood.data.level].box}`}>
              <Icon name="rainy" />{LEVEL[flood.data.level].title} · {flood.data.rain_mm} mm
            </span>
          )}
        </>
      }
    />
    </>
  );
}

export default function UserApp() {
  const { data: session, isPending } = authClient.useSession();
  if (isPending) return <div className="p-gutter-xl"><Notice>Loading…</Notice></div>;
  if (!session) return <Navigate to="/login" replace />;
  return <Signed suggestedName={session.user.name} logout={() => authClient.signOut()} />;
}
