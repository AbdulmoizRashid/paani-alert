import { useEffect, useRef, useState } from 'react';
import { Icon } from '../ui.jsx';

const MAX_SECONDS = 60;

export default function VoiceRecorder({ value, onChange }) {
  const recorder = useRef(null);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState('');
  const [url, setUrl] = useState('');

  useEffect(() => {
    if (!value) return setUrl('');
    const next = URL.createObjectURL(value);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [value]);
  useEffect(() => () => recorder.current?.state === 'recording' && recorder.current.stop(), []);

  async function start() {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const media = new MediaRecorder(stream);
      const parts = [];
      const timer = setTimeout(() => media.state === 'recording' && media.stop(), MAX_SECONDS * 1000);
      media.ondataavailable = (e) => parts.push(e.data);
      media.onstop = () => {
        clearTimeout(timer);
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        onChange(new Blob(parts, { type: media.mimeType }));
      };
      recorder.current = media;
      media.start();
      setRecording(true);
    } catch {
      setError('Microphone is not available. Write the details instead.');
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-gutter-sm">
      <button type="button" className={recording ? 'btn-primary' : 'btn-soft'} onClick={() => (recording ? recorder.current.stop() : start())}>
        <Icon name={recording ? 'stop_circle' : 'mic'} /> {recording ? 'Stop recording' : 'Voice note'}
      </button>
      {url && <><audio controls src={url} /><button type="button" className="btn-soft" onClick={() => onChange(null)}>Remove</button></>}
      {error && <span className="muted">{error}</span>}
    </div>
  );
}
