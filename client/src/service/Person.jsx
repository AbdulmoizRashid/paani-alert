export default function Person({ name, phone, address }) {
  return (
    <p className="font-label text-label-md">
      <b className="text-deep-navy">{name}</b>{phone && <> · <a className="text-light-secondary underline" href={`tel:${phone}`}>{phone}</a></>}
      {address && <span className="block text-light-on-surface-variant">{address}</span>}
    </p>
  );
}
