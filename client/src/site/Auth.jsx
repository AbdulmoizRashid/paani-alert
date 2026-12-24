import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api, useAction, userToken } from '../api.js';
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

function useSignIn() {
  const navigate = useNavigate();
  const action = useAction();
  const signIn = (path, body) => action.run(async () => {
    userToken.set((await api(path, { json: body })).token);
    navigate('/app');
  });
  return { ...action, signIn };
}

export function LoginPage() {
  const { busy, message, signIn } = useSignIn();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  if (userToken.get()) return <Navigate to="/app" replace />;
  return (
    <Frame title="Log in" sub="Apne phone number se login karein">
      <form className="flex flex-col gap-gutter-md" onSubmit={(e) => { e.preventDefault(); signIn('/login', { phone, password }); }}>
        <Field label="Phone number"><input className="field" type="tel" required autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        <Field label="Password"><input className="field" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <button className="btn-primary py-gutter-md text-label-lg" disabled={busy}>Log in</button>
        <Message value={message} />
      </form>
      <p>New here? <Link to="/register" className="text-light-secondary underline">Create an account</Link></p>
    </Frame>
  );
}

export function RegisterPage() {
  const { busy, message, signIn } = useSignIn();
  if (userToken.get()) return <Navigate to="/app" replace />;
  return (
    <Frame title="Create your account" sub="Apni maloomat likhein. The service team uses them to reach you.">
      <ProfileForm button="Create account" busy={busy} onSave={(form) => signIn('/users', form)} />
      <Message value={message} />
      <p>Already registered? <Link to="/login" className="text-light-secondary underline">Log in</Link></p>
    </Frame>
  );
}
