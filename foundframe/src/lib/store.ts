// The demo's "backend": one document in IndexedDB plus the photo files, so
// every visitor gets a private event that survives reloads and never touches
// a server. The first visit copies the demo event in from ./seed/.

import { idbDestroy, idbGet, idbPut } from './idb';
import { clearImageUrls, IMAGE_CACHE } from './img';
import type { Brand, Db, EventRec, Guest, Photo } from './types';

const DOC = 'db';
export const CHANGE_EVENT = 'foundframe:changed';

let cache: Db | null = null;
let loading: Promise<Db> | null = null;

// Other tabs (the studio in one, a guest gallery in another) hear every change.
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('foundframe') : null;
channel?.addEventListener('message', () => {
  cache = null;
  loading = null;
  window.dispatchEvent(new Event(CHANGE_EVENT));
});

// Setup progress, for the first-visit screen.
type Progress = { done: number; total: number };
let progress: Progress = { done: 0, total: 0 };
const listeners = new Set<(p: Progress) => void>();
export function onSeedProgress(fn: (p: Progress) => void) {
  listeners.add(fn);
  fn(progress);
  return () => void listeners.delete(fn);
}
function report(p: Progress) {
  progress = p;
  listeners.forEach((fn) => fn(p));
}

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** A 40-character secret for a guest's gallery link (160 random bits). */
export function newToken(): string {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const photoKey = (eventId: string, file: string) => `events/${eventId}/photos/original/${file}`;

export function loadDb(): Promise<Db> {
  if (cache) return Promise.resolve(cache);
  if (!loading) {
    loading = (async () => {
      const stored = await idbGet<Db>('kv', DOC);
      cache = stored?.version === 2 ? stored : await importSeed();
      return cache;
    })().catch((e) => {
      loading = null;
      throw e;
    });
  }
  return loading;
}

interface SeedManifest {
  event: { id: string; name: string; date: string; venue: string };
  guests: { id: string; name: string; contact: string; selfie?: string }[];
  photos: { file: string; w: number; h: number; takenAt: string; highlight: boolean; people: Photo['people']; checkFaces?: boolean }[];
}

export const DEFAULT_BRAND: Brand = { accent: '#2F6F63', mode: 'light', frame: 'band', mark: 'MM' };

async function importSeed(): Promise<Db> {
  const base = `${import.meta.env.BASE_URL}seed/`;
  const res = await fetch(`${base}manifest.json`);
  if (!res.ok) throw new Error('The demo event could not be loaded. Check your connection and reload.');
  const m = (await res.json()) as SeedManifest;
  const total = m.photos.length;
  report({ done: 0, total });

  let done = 0;
  const queue = m.photos.map((p, i) => ({ p, i }));
  const photos: Photo[] = new Array(total);
  async function worker() {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const { p, i } = item;
      const key = photoKey(m.event.id, p.file);
      const r = await fetch(base + p.file);
      if (!r.ok) throw new Error(`Couldn't load ${p.file}`);
      await idbPut('blobs', key, await r.blob());
      photos[i] = {
        id: `ph-${String(i + 1).padStart(2, '0')}`, eventId: m.event.id, key, n: i + 1, w: p.w, h: p.h, takenAt: p.takenAt,
        people: p.people.map((x) => ({ ...x, source: 'tag' as const })), highlight: p.highlight, source: 'seed', checkFaces: p.checkFaces,
      };
      report({ done: ++done, total });
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  for (const g of m.guests) {
    if (!g.selfie) continue;
    const r = await fetch(base + g.selfie);
    if (!r.ok) throw new Error(`Couldn't load ${g.selfie}`);
    await idbPut('blobs', `events/${m.event.id}/selfies/${g.selfie}`, await r.blob());
  }

  const event: EventRec = { ...m.event, brand: { ...DEFAULT_BRAND } };
  const consentAt = `${m.event.date}T18:52:00-06:00`;
  const guests: Guest[] = m.guests.map(({ selfie, ...g }) => ({
    ...g, eventId: event.id, token: newToken(), consentAt, ...(selfie ? { selfieKey: `events/${event.id}/selfies/${selfie}` } : {}),
  }));
  const db: Db = { version: 2, events: [event], guests, photos };
  await idbPut('kv', DOC, db);
  return db;
}

/** Apply a change to the demo database and tell every open view about it. */
// Changes run one at a time, so background matching and a guest signing up
// can't overwrite each other's work.
let queue: Promise<unknown> = Promise.resolve();
export function mutate(fn: (db: Db) => void): Promise<Db> {
  const run = queue.then(async () => {
    const next = structuredClone(await loadDb());
    fn(next);
    await idbPut('kv', DOC, next);
    cache = next;
    channel?.postMessage('changed');
    window.dispatchEvent(new Event(CHANGE_EVENT));
    return next;
  });
  queue = run.catch(() => undefined);
  return run;
}

/** Wipe the demo: database, photo files and rendered images. */
export async function resetDemo() {
  cache = null;
  loading = null;
  clearImageUrls();
  await idbDestroy();
  try {
    await caches.delete(IMAGE_CACHE);
  } catch {
    /* Cache Storage unavailable */
  }
  channel?.postMessage('changed');
}
