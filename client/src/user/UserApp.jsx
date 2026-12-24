import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { api, useApi, userToken } from '../api.js';
import Shell from '../Shell.jsx';
import { Icon, LEVEL, Message, Notice } from '../ui.jsx';

const LINKS = [
  ['/app', 'dashboard', 'Dashboard', 'Mera page'],
  ['/app/report', 'add_a_photo', 'Report a problem', 'Masla batayein'],
  ['/app/order', 'local_shipping', 'Order container', 'Container mangwayein'],
  ['/app/warnings', 'thunderstorm', 'Flood warnings', 'Barish alert'],
  ['/app/map', 'map', 'Map', 'Naqsha'],
  ['/app/profile', 'person', 'My details', 'Meri maloomat'],
];

function Signed({ onSignOut }) {
  const logout = () => api('/logout', { method: 'POST' }).catch(() => {}).finally(onSignOut);
  const me = useApi('/me', 60000);
  const flood = useApi('/flood', 900000);
  useEffect(() => {
    if (me.status === 401) onSignOut();
  }, [me.status, onSignOut]);
  if (!me.data) return <div className="p-gutter-xl"><Notice error={me.error}>Loading…</Notice></div>;
  return (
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
  );
}

export default function UserApp() {
  const [signedIn, setSignedIn] = useState(Boolean(userToken.get()));
  const [signOut] = useState(() => () => { userToken.set(null); setSignedIn(false); });
  return signedIn ? <Signed onSignOut={signOut} /> : <Navigate to="/login" replace />;
}
