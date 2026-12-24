import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, driverToken, logoutSide, useAction, useApi } from '../api.js';
import Shell from '../Shell.jsx';
import { Field, Message, Notice } from '../ui.jsx';

const LINKS = [
  ['/driver', 'local_shipping', 'Deliveries', 'Mere orders'],
  ['/driver/complaints', 'support_agent', 'Complaints', 'Shikayat'],
];

function Login({ onDone }) {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const { busy, message, run } = useAction();
  const submit = (event) => {
    event.preventDefault();
    run(async () => {
      driverToken.set((await api('/driver/login', { json: { phone, password } })).token);
      onDone();
    });
  };
  return (
    <div className="flex min-h-screen items-center justify-center bg-deep-navy p-gutter-md">
      <form onSubmit={submit} className="card flex w-full max-w-sm flex-col gap-gutter-md">
        <h1 className="title">Driver login</h1>
        <p className="muted">Account service team banati hai.</p>
        <Field label="Phone number"><input className="field" type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        <Field label="Password"><input className="field" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <button className="btn-primary" disabled={busy}>Log in</button>
        <Message value={message} />
        <Link to="/" className="font-label text-label-md text-light-secondary">← Website</Link>
      </form>
    </div>
  );
}

function Signed({ onSignOut }) {
  const me = useApi('/driver/me', 30000);
  useEffect(() => {
    if (me.status === 401) onSignOut();
  }, [me.status, onSignOut]);
  if (!me.data) return <div className="p-gutter-xl"><Notice error={me.error}>Loading…</Notice></div>;
  return (
    <Shell subtitle="Driver" links={LINKS}
      header={<><span className="font-headline text-title-lg text-deep-navy">{me.data.name} · {me.data.vehicle}</span><button type="button" className="btn-soft" onClick={() => logoutSide('driver', onSignOut)}>Log out</button></>} />
  );
}

export default function DriverApp() {
  const [signedIn, setSignedIn] = useState(Boolean(driverToken.get()));
  const [signOut] = useState(() => () => { driverToken.set(null); setSignedIn(false); });
  return signedIn ? <Signed onSignOut={signOut} /> : <Login onDone={() => setSignedIn(true)} />;
}
