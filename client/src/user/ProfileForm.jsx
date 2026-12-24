import { useState } from 'react';
import { Field } from '../ui.jsx';

// Phone and password are asked only when the account is created; the phone is the login.
export default function ProfileForm({ initial, button, busy, onSave }) {
  const [form, setForm] = useState({ name: initial?.name ?? '', address: initial?.address ?? '', phone: initial?.phone ?? '', password: '' });
  const bind = (key) => ({ className: 'field', required: true, value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });
  return (
    <form className="flex flex-col gap-gutter-md" onSubmit={(e) => { e.preventDefault(); onSave(form); }}>
      <Field label="Name / Naam"><input {...bind('name')} minLength="2" maxLength="60" autoComplete="name" /></Field>
      <Field label="Address / Pata"><textarea {...bind('address')} minLength="5" maxLength="200" rows="2" /></Field>
      <Field label="Phone number"><input {...bind('phone')} disabled={Boolean(initial)} type="tel" pattern="\+?[0-9][0-9 \-]{8,16}" placeholder="03xx xxxxxxx" autoComplete="tel" /></Field>
      {!initial && <Field label="Password (8+ characters)"><input {...bind('password')} type="password" minLength="8" maxLength="100" autoComplete="new-password" /></Field>}
      <button className="btn-primary py-gutter-md text-label-lg" disabled={busy}>{button}</button>
    </form>
  );
}
