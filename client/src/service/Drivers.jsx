import { useState } from 'react';
import { api, useAction, useApi } from '../api.js';
import { Field, Loading, Message, Title } from '../ui.jsx';

const EMPTY = { name: '', phone: '', password: '', vehicle: '', provider_id: '' };

export default function Drivers() {
  const drivers = useApi('/service/drivers');
  const providers = useApi('/service/providers');
  const { busy, message, run } = useAction(drivers.reload);
  const [form, setForm] = useState(EMPTY);
  const bind = (key) => ({ className: 'field', required: true, value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });
  const add = async (event) => {
    event.preventDefault();
    if (await run(() => api('/service/drivers', { json: form }), 'Driver added. Give them their phone number and password.')) setForm(EMPTY);
  };
  const reset = (id) => (event) => {
    event.preventDefault();
    const box = event.target.elements.password;
    run(async () => { await api(`/service/drivers/${id}/password`, { json: { password: box.value } }); box.value = ''; }, 'New password saved.');
  };
  return (
    <div>
      <Title sub="Drivers log in at /driver">Drivers</Title>
      <Message value={message} />
      <div className="mt-gutter-md grid items-start gap-gutter-lg lg:grid-cols-2">
        <form onSubmit={add} className="card flex flex-col gap-gutter-md">
          <h2 className="title">Add driver</h2>
          <Field label="Name"><input {...bind('name')} minLength="2" maxLength="60" /></Field>
          <Field label="Phone"><input {...bind('phone')} type="tel" pattern="\+?[0-9][0-9 \-]{8,16}" /></Field>
          <Field label="Password (8+ characters)"><input {...bind('password')} type="password" minLength="8" autoComplete="new-password" /></Field>
          <Field label="Tanker number"><input {...bind('vehicle')} minLength="3" maxLength="20" /></Field>
          <Field label="Provider"><select {...bind('provider_id')}><option value="" disabled>Choose…</option>{providers.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
          <button className="btn-primary" disabled={busy}>Add driver</button>
        </form>
        <section className="card flex flex-col gap-gutter-sm">
          <Loading state={drivers} empty="No drivers yet.">
            {drivers.data?.map((d) => (
              <div key={d.id} className="border-b border-light-outline-variant py-gutter-sm last:border-0">
                <b className="text-deep-navy">{d.name}</b> · {d.phone} · {d.vehicle} · {d.provider}
                <form onSubmit={reset(d.id)} className="mt-gutter-xs flex gap-gutter-sm">
                  <input name="password" type="password" required minLength="8" autoComplete="new-password" className="field" placeholder="New password" />
                  <button className="btn-soft" disabled={busy}>Reset</button>
                </form>
              </div>
            ))}
          </Loading>
        </section>
      </div>
    </div>
  );
}
