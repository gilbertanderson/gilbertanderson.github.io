// Formatting for invitations, tickets and member cards.

const ORDINALS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth',
  'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth',
  'twentieth', 'twenty-first', 'twenty-second', 'twenty-third', 'twenty-fourth', 'twenty-fifth', 'twenty-sixth',
  'twenty-seventh', 'twenty-eighth', 'twenty-ninth', 'thirtieth', 'thirty-first'];
const HOURS = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Saturday, the twelfth of December", the way an invitation says it. */
export function formalDate(iso: string): string {
  const d = new Date(iso);
  const weekday = d.toLocaleDateString('en-US', { weekday: 'long' });
  const month = d.toLocaleDateString('en-US', { month: 'long' });
  return `${weekday}, the ${ORDINALS[d.getDate()]} of ${month}`;
}

/** "Half past seven in the evening". */
export function formalTime(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours();
  const m = d.getMinutes();
  const part = (hour: number) => (hour < 12 ? 'in the morning' : hour < 17 ? 'in the afternoon' : 'in the evening');
  const name = (hour: number) => HOURS[hour % 12];
  if (h === 12 && m === 0) return 'Noon';
  if (m === 0) return cap(`${name(h)} o’clock ${part(h)}`);
  if (m === 30) return cap(`half past ${name(h)} ${part(h)}`);
  if (m === 15) return cap(`a quarter past ${name(h)} ${part(h)}`);
  if (m === 45) return cap(`a quarter to ${name(h + 1)} ${part(h + 1)}`);
  return cap(`${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} ${part(h)}`).replace(/ (AM|PM) /, ' ');
}

export function dateBlock(iso: string) {
  const d = new Date(iso);
  return {
    day: String(d.getDate()),
    month: d.toLocaleDateString('en-US', { month: 'short' }),
    weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
  };
}

export const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

/** "Tonight", "Tomorrow", "In 5 days", "Dec 12". */
export function whenLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(d) - start(today)) / 86_400_000);
  if (days === 0) return d.getHours() >= 17 ? 'Tonight' : 'Today';
  if (days === 1) return 'Tomorrow';
  if (days > 1 && days < 7) return d.toLocaleDateString('en-US', { weekday: 'long' });
  if (days < 0) return shortDate(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export const dues = (price: number) => (price === 0 ? 'No dues' : `$${price} a month`);
export const memberNo = (n: number | null | undefined) => (n == null ? 'Pending' : `No. ${String(n).padStart(4, '0')}`);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function greeting(d = new Date()): string {
  const h = d.getHours();
  return h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** Seeded photos are stored as photo:<name> and ship in public/photos. */
export function photoSrc(token?: string): string | undefined {
  if (!token) return undefined;
  if (token.startsWith('photo:')) return `${import.meta.env.BASE_URL}photos/${token.slice(6)}.jpg`;
  return token;
}

export const firstName = (name?: string) => (name ?? '').trim().split(/\s+/)[0] ?? '';

/** Local date and time input values ("2026-12-12", "20:00") for an ISO time. */
export function toInputs(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return { date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, time: `${p(d.getHours())}:${p(d.getMinutes())}` };
}

/** "Just now", "5m ago", "3h ago", "2d ago", or the date for older things. */
export function timeAgo(iso: string): string {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
