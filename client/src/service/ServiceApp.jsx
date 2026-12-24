import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, logoutSide, serviceToken, useAction, useApi } from '../api.js';
import Shell from '../Shell.jsx';
import { Field, Message, Notice } from '../ui.jsx';

const LINKS = [
  ['/service', 'dashboard', 'Overview'],
  ['/service/reports', 'assignment', 'Reports'],
  ['/service/orders', 'local_shipping', 'Orders'],
  ['/service/drivers', 'badge', 'Drivers'],
  ['/service/complaints', 'support_agent', 'Complaints'],
  ['/service/availability', 'event_available', 'Availability'],
  ['/service/users', 'group', 'Users'],
  ['/service/warnings', 'thunderstorm', 'Flood warnings'],
];

function Login({ onDone }) {
  const [password, setPassword] = useState('');
  const { busy, message, run } = useAction();
  const submit = (event) => {
    event.preventDefault();
    run(async () => {
      serviceToken.set((await api('/service/login', { json: { password } })).token);
      onDone();
    });
  };
  return (
    <div className="flex min-h-screen items-center justify-center bg-deep-navy p-gutter-md">
      <form onSubmit={submit} className="card flex w-full max-w-sm flex-col gap-gutter-md">
        <h1 className="title">Service team login</h1>
        <Field label="Password"><input type="password" required className="field" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <button className="btn-primary" disabled={busy}>Log in</button>
        <Message value={message} />
        <Link to="/" className="font-label text-label-md text-light-secondary">← Website</Link>
      </form>
    </div>
  );
}

function Signed({ onSignOut }) {
  const check = useApi('/service/providers', 30000);
  const logout = () => logoutSide('service', onSignOut);
  useEffect(() => {
    if (check.status === 401) onSignOut();
  }, [check.status, onSignOut]);
  if (!check.data) return <div className="p-gutter-xl"><Notice error={check.error}>Loading…</Notice></div>;
  return (
    <Shell
      subtitle="Service dashboard"
      links={LINKS}
      header={<><span className="font-headline text-title-lg text-deep-navy">Service team</span><button type="button" className="btn-soft" onClick={logout}>Log out</button></>}
    />
  );
}

export default function ServiceApp() {
  const [signedIn, setSignedIn] = useState(Boolean(serviceToken.get()));
  const [signOut] = useState(() => () => { serviceToken.set(null); setSignedIn(false); });
  return signedIn ? <Signed onSignOut={signOut} /> : <Login onDone={() => setSignedIn(true)} />;
}
