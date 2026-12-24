import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api, useAction } from '../api.js';
import { authClient, must } from '../auth.js';
import ProfileForm from '../user/ProfileForm.jsx';
import { Field, Message } from '../ui.jsx';
import Brand from './Brand.jsx';

const Frame = ({ title, sub, children }) => (
  <div className="flex min-h-screen items-center justify-center bg-deep-navy p-gutter-md">
    <section className="card flex w-full max-w-md flex-col gap-gutter-md">
      <Brand />
      <div><h1 className="title">{title}</h1><p className="muted">{sub}</p></div>
      {children}
      <Link to="/service" className="font-label text-label-md text-light-secondary">Service team login →</Link>
    </section>
  </div>
);

export function LoginPage() {
  const { data: session } = authClient.useSession();
  const { busy, message, run } = useAction();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  if (session) return <Navigate to="/app" replace />;
  return (
    <Frame title="Log in" sub="Apne email se login karein">
      <form className="flex flex-col gap-gutter-md" onSubmit={(e) => { e.preventDefault(); run(() => must(authClient.signIn.email({ email, password }))); }}>
        <Field label="Email"><input className="field" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Password"><input className="field" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <button className="btn-primary py-gutter-md text-label-lg" disabled={busy}>Log in</button>
        <Message value={message} />
      </form>
      <p>New here? <Link to="/register" className="text-light-secondary underline">Create an account</Link></p>
    </Frame>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { busy, message, run } = useAction();
  const create = ({ name, address, phone, email, password }) => run(async () => {
    await must(authClient.signUp.email({ name, email, password }));
    // If this fails, the dashboard asks for the details again.
    await api('/users', { json: { name, address, phone } }).catch(() => {});
    navigate('/app');
  });
  return (
    <Frame title="Create your account" sub="Apni maloomat likhein. The service team uses them to reach you.">
      <ProfileForm withAccount button="Create account" busy={busy} onSave={create} />
      <Message value={message} />
      <p>Already registered? <Link to="/login" className="text-light-secondary underline">Log in</Link></p>
    </Frame>
  );
}
