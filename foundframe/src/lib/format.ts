// Dates, times and counts, written the way people say them.

const LONG = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const SHORT = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });

/** "Saturday, November 14, 2026" from "2026-11-14". */
export const longDate = (ymd: string) => (/^\d{4}-\d{2}-\d{2}$/.test(ymd) ? LONG.format(new Date(`${ymd}T12:00:00Z`)) : ymd);
/** "November 14" */
export const shortDate = (ymd: string) => (/^\d{4}-\d{2}-\d{2}$/.test(ymd) ? SHORT.format(new Date(`${ymd}T12:00:00Z`)) : ymd);

/** The clock time a photo was taken at the event, from its local ISO time: "7:48 pm". */
export function clockTime(iso: string): string {
  const m = /T(\d{2}):(\d{2})/.exec(iso);
  if (!m) return '';
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'am' : 'pm'}`;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Show enough of an email or phone number to recognize it, not to use it. */
export function maskContact(c: string): string {
  const at = c.indexOf('@');
  if (at > 0) return `${c[0]}•••${c.slice(at)}`;
  const digits = c.replace(/\D/g, '');
  return digits.length >= 4 ? `••• ••• ${digits.slice(-4)}` : '•••';
}

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'photo';
