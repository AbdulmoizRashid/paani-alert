import { useState } from 'react';
import { api, useAction, useApi } from '../api.js';
import { Field, Icon, Message, Notice } from '../ui.jsx';
import VoiceRecorder from './VoiceRecorder.jsx';
import { STAGE, when } from './format.js';

const ICONS = { late: 'schedule', overcharge: 'payments', short: 'water_loss', dirty: 'water_damage', behaviour: 'sentiment_dissatisfied', other: 'help' };

/** Three steps: booking, what went wrong, details. path: "/me/complaints" or "/driver/complaints". */
export default function NewComplaint({ orders, path, initialOrder, onSent }) {
  const categories = useApi('/complaint-categories', 3600000);
  const { busy, message, run } = useAction();
  const [orderId, setOrderId] = useState(initialOrder ?? '');
  const [category, setCategory] = useState('');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState(null);
  const [voice, setVoice] = useState(null);
  const [number, setNumber] = useState('');
  const order = orders.find((o) => o.id === Number(orderId));

  const submit = (event) => {
    event.preventDefault();
    run(async () => {
      if (!order || !category) throw new Error('Pehle booking aur masla chunein.');
      const form = new FormData();
      Object.entries({ order_id: order.id, category, note }).forEach(([k, v]) => form.append(k, v));
      if (photo) form.append('photo', photo);
      if (voice) form.append('voice', voice, 'voice-note');
      const made = await api(path, { form });
      setNumber(made.number);
      setCategory(''); setNote(''); setPhoto(null); setVoice(null);
      onSent();
    });
  };

  if (number) {
    return (
      <section className="card flex flex-col items-center gap-gutter-md text-center">
        <Icon name="check_circle" className="text-display-lg text-status-fixed" />
        <h2 className="title">Complaint number {number}</h2>
        <button type="button" className="btn-soft" onClick={() => setNumber('')}>Another complaint</button>
      </section>
    );
  }
  const chosen = categories.data?.find((c) => c.id === category);
  return (
    <form onSubmit={submit} className="card flex flex-col gap-gutter-lg">
      <Field label="1. Kaunsi booking?">
        <select className="field" required value={orderId} onChange={(e) => setOrderId(e.target.value)}>
          <option value="" disabled>Choose…</option>
          {orders.map((o) => <option key={o.id} value={o.id}>#{o.id} · {o.gallons} gal · {o.area}</option>)}
        </select>
      </Field>
      {order && (
        <p className="rounded-md bg-light-surface-container-low p-gutter-md text-label-md">
          {when(order.created_at)} · {STAGE[order.stage]}<br />
          Tanker: {order.driver?.vehicle ?? '—'} · Driver: {order.driver?.name ?? '—'} · {order.slot?.provider ?? '—'}
        </p>
      )}
      <fieldset>
        <legend className="mb-gutter-sm font-label text-label-lg text-deep-navy">2. Masla kya hai?</legend>
        <div className="grid grid-cols-3 gap-gutter-sm">
          {categories.data?.map((c) => (
            <button key={c.id} type="button" aria-pressed={category === c.id} onClick={() => setCategory(c.id)} className={`flex flex-col items-center gap-gutter-xs rounded-md border p-gutter-md text-label-md ${category === c.id ? 'border-deep-navy bg-deep-navy text-light-on-primary' : 'border-light-outline-variant'}`}>
              <Icon name={ICONS[c.id]} className="text-display-lg-mobile" />{c.label}
            </button>
          ))}
        </div>
      </fieldset>
      {chosen && <Notice>Priority {chosen.priority}. Pehla jawab {chosen.answer_minutes < 60 ? `${chosen.answer_minutes} minute` : `${chosen.answer_minutes / 60} ghante`} mein, hal {chosen.solve_minutes / 60} ghante mein.</Notice>}
      <Field label="3. Tafseel (optional)"><textarea className="field" rows="3" maxLength="300" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <VoiceRecorder value={voice} onChange={setVoice} />
      <Field label="Photo (optional)"><input type="file" accept="image/jpeg,image/png" onChange={(e) => setPhoto(e.target.files[0] ?? null)} /></Field>
      <Message value={message} />
      <button className="btn-primary py-gutter-md text-label-lg" disabled={busy}>Submit complaint</button>
    </form>
  );
}
