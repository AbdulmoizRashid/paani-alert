import { useEffect } from 'react';
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';

export const KARACHI = [24.8607, 67.0011];

export const STATUS = {
  new: { label: 'New', icon: 'error', color: '#D64545', chip: 'bg-status-new-container text-on-status-new-container border-status-new' },
  in_progress: { label: 'In progress', icon: 'engineering', color: '#F08C2E', chip: 'bg-status-progress-container text-on-status-progress-container border-status-progress' },
  fix_submitted: { label: 'Needs your proof', icon: 'photo_camera', color: '#F08C2E', chip: 'bg-status-progress-container text-on-status-progress-container border-status-progress' },
  fixed: { label: 'Fixed', icon: 'check_circle', color: '#2E9E5B', chip: 'bg-status-fixed-container text-on-status-fixed-container border-status-fixed' },
};

export const LEVEL = {
  clear: { title: 'No flood alert', text: 'Abhi koi khatra nahi.', box: 'bg-status-fixed-container text-on-status-fixed-container' },
  watch: { title: 'Rain Watch', text: 'Barish ka imkaan hai. Apna raasta soch kar chunein.', box: 'bg-amber-alert text-on-amber-alert' },
  warning: { title: 'Flood Warning', text: 'Sailabi paani se door rahein, khaas tor par bijli ke khambon ke paas.', box: 'bg-status-new-container text-on-status-new-container' },
};

export const Icon = ({ name, className = '' }) => (
  <span className={`material-symbols-outlined ${className}`} aria-hidden="true">{name}</span>
);

export const Badge = ({ status }) => (
  <span className={`inline-flex shrink-0 items-center gap-gutter-xs rounded-full border px-gutter-md py-gutter-xs font-label text-label-md ${STATUS[status].chip}`}>
    <Icon name={STATUS[status].icon} />{STATUS[status].label}
  </span>
);

export const Notice = ({ error, children }) => (
  <p role={error ? 'alert' : 'status'} className={`rounded-md p-gutter-md font-label text-label-md ${error ? 'bg-status-new-container text-on-status-new-container' : 'bg-light-surface-container-low text-light-on-surface-variant'}`}>
    {error || children}
  </p>
);

function Clicks({ onPick }) {
  useMapEvents({ click: (e) => onPick([e.latlng.lat, e.latlng.lng]) });
  return null;
}

/** Move the map when the selected spot is outside the view, e.g. after GPS. */
function Follow({ point }) {
  const map = useMap();
  useEffect(() => {
    if (point && !map.getBounds().contains(point)) map.setView(point, 15);
  }, [map, point]);
  return null;
}

/** Markers: { id, lat, lon, color, label }. */
export function Map({ markers = [], point, onPick, onSelect, zoom = 11 }) {
  return (
    <MapContainer center={point ?? KARACHI} zoom={zoom} scrollWheelZoom={false}>
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap contributors" />
      <Follow point={point} />
      {onPick && <Clicks onPick={onPick} />}
      {markers.map((m) => (
        <CircleMarker key={m.id} center={[m.lat, m.lon]} radius={10} pathOptions={{ color: m.color, fillOpacity: 0.7 }} eventHandlers={{ click: () => onSelect?.(m.id) }}>
          <Tooltip>{m.label}</Tooltip>
        </CircleMarker>
      ))}
      {point && <CircleMarker center={point} radius={8} pathOptions={{ color: '#14245C', fillOpacity: 1 }}><Tooltip>Selected spot</Tooltip></CircleMarker>}
    </MapContainer>
  );
}

export const locate = (onFound, onError) =>
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => onFound([coords.latitude, coords.longitude]),
    () => onError('Location is not available. Tap the map instead.'),
  );

export const Title = ({ children, sub }) => (
  <div className="mb-gutter-lg">
    <h1 className="font-headline text-headline-lg text-deep-navy">{children}</h1>
    {sub && <p className="muted">{sub}</p>}
  </div>
);

export const Field = ({ label, children }) => (
  <label className="block"><span className="mb-gutter-xs block font-label text-label-lg text-deep-navy">{label}</span>{children}</label>
);

export const Message = ({ value }) => (value ? <Notice error={value.error}>{value.ok}</Notice> : null);

export const Loading = ({ state, empty, children }) => {
  if (!state.data) return <Notice error={state.error}>Loading…</Notice>;
  return state.data.length === 0 ? <Notice>{empty}</Notice> : children;
};

export const photoUrl = (report, which) => `/api/reports/${report.id}/photo/${which}?key=${report.photo_key}`;

export const slotText = (slot) => `${slot.date} · ${slot.start_time}–${slot.end_time}`;

export const WarningList = ({ items, actions }) => items.map((w) => (
  <div key={w.id} className={`rounded-md p-gutter-md ${w.verified ? 'bg-amber-container text-on-amber-container' : 'bg-light-surface-container-low'}`}>
    <p className="font-label text-label-lg">{w.area}: {w.message}</p>
    <p className="text-label-md">
      {w.from_service ? 'Service alert' : w.verified ? 'Resident report · verified' : 'Resident report · not verified'} · {new Date(w.created_at).toLocaleString()}
    </p>
    {actions?.(w)}
  </div>
));
