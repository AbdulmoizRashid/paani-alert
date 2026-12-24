import { useState } from 'react';
import { api, useAction, useApi } from '../api.js';
import { Field, Loading, Message, Title, slotText } from '../ui.jsx';

const EMPTY = { provider_id: '', area: 'Gulshan-e-Iqbal', gallons: 2000, date: '', start_time: '09:00', end_time: '12:00', capacity: 1, price: '' };

export default function Availability() {
  const meta = useApi('/meta', 3600000);
  const providers = useApi('/service/providers');
  const slots = useApi('/service/slots');
  const { busy, message, run } = useAction(() => { providers.reload(); slots.reload(); });
  const [provider, setProvider] = useState({ name: '', phone: '' });
  const [slot, setSlot] = useState(EMPTY);
  const bind = (key) => ({ className: 'field', required: true, value: slot[key], onChange: (e) => setSlot({ ...slot, [key]: e.target.value }) });

  const addProvider = async (event) => {
    event.preventDefault();
    if (await run(() => api('/service/providers', { json: provider }), 'Container provider added.')) setProvider({ name: '', phone: '' });
  };
  const addSlot = (event) => {
    event.preventDefault();
    run(() => api('/service/slots', { json: slot }), 'Availability added. Users can book it now.');
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <Title sub="Container providers, locations, dates and timings">Availability</Title>
      <Message value={message} />
      <div className="grid items-start gap-gutter-lg lg:grid-cols-2">
        <form onSubmit={addProvider} className="card flex flex-col gap-gutter-md">
          <h2 className="title">1. Container providers</h2>
          <Field label="Name"><input className="field" required minLength="2" maxLength="60" value={provider.name} onChange={(e) => setProvider({ ...provider, name: e.target.value })} /></Field>
          <Field label="Phone"><input className="field" type="tel" required pattern="\+?[0-9][0-9 \-]{8,16}" value={provider.phone} onChange={(e) => setProvider({ ...provider, phone: e.target.value })} /></Field>
          <button className="btn-primary" disabled={busy}>Add provider</button>
          {providers.data?.map((p) => <p key={p.id} className="border-t border-light-outline-variant pt-gutter-sm">{p.name} · {p.phone}</p>)}
        </form>
        <form onSubmit={addSlot} className="card flex flex-col gap-gutter-md">
          <h2 className="title">2. Add available time</h2>
          <Field label="Provider"><select {...bind('provider_id')}><option value="" disabled>Choose…</option>{providers.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
          <Field label="Location (area)"><select {...bind('area')}>{(meta.data?.areas ?? [slot.area]).map((a) => <option key={a}>{a}</option>)}</select></Field>
          <div className="grid grid-cols-2 gap-gutter-md">
            <Field label="Date"><input type="date" {...bind('date')} /></Field>
            <Field label="Size (gallons)"><select {...bind('gallons')}>{(meta.data?.gallons ?? [slot.gallons]).map((g) => <option key={g}>{g}</option>)}</select></Field>
            <Field label="From"><input type="time" {...bind('start_time')} /></Field>
            <Field label="To"><input type="time" {...bind('end_time')} /></Field>
          </div>
          <Field label="How many containers?"><input type="number" min="1" max="100" {...bind('capacity')} /></Field>
          <Field label="Price per container (Rs)"><input type="number" min="0" {...bind('price')} /></Field>
          <button className="btn-primary" disabled={busy}>Add availability</button>
        </form>
      </div>
      <section className="card flex flex-col gap-gutter-sm">
        <h2 className="title">Added times</h2>
        <Loading state={slots} empty="Nothing added yet.">
          {slots.data?.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-variant py-gutter-sm last:border-0">
              <span><b className="text-deep-navy">{slotText(s)}</b> · {s.area} · {s.gallons} gal · {s.provider} · Rs {s.price} · {s.free} of {s.capacity} free</span>
              {s.free === s.capacity && <button type="button" className="btn-soft" disabled={busy} onClick={() => run(() => api(`/service/slots/${s.id}`, { method: 'DELETE' }))}>Remove</button>}
            </div>
          ))}
        </Loading>
      </section>
    </div>
  );
}
