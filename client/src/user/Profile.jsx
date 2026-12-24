import { useOutletContext } from 'react-router-dom';
import { api, useAction } from '../api.js';
import { Message, Title } from '../ui.jsx';
import ProfileForm from './ProfileForm.jsx';

export default function Profile() {
  const { me, reloadMe } = useOutletContext();
  const { busy, message, run } = useAction(reloadMe);
  return (
    <div className="max-w-md">
      <Title>My details</Title>
      <section className="card flex flex-col gap-gutter-md">
        <ProfileForm initial={me} lockPhone button="Save" busy={busy} onSave={(p) => run(() => api('/me', { json: p, method: 'PUT' }), 'Saved.')} />
        <Message value={message} />
      </section>
    </div>
  );
}
