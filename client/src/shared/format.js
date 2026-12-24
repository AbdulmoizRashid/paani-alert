export const when = (iso) => (iso ? new Date(iso).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const clock = (hhmm) => new Date(`2000-01-01T${hhmm}`).toLocaleTimeString('en-PK', { hour: 'numeric', minute: '2-digit' });
export const windowText = (slot) => `${slot.date}, ${clock(slot.start_time)} se ${clock(slot.end_time)} ke darmiyan`;
export const STAGE = { waiting: 'Waiting for a time', confirmed: 'Confirmed', on_the_way: 'On the way', delivered: 'Delivered', disputed: 'Disputed' };
