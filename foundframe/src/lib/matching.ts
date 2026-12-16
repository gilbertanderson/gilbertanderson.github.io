// Runs face matching over the event: reads each guest's selfie, then every real
// photo that hasn't been checked, and updates who's in it one photo at a time,
// so open galleries fill up as photos are matched.

import { findFaces, learnFrom, loadFaceMath, matchPeople } from './faces';
import { loadDb, mutate } from './store';
import { runUpscaling, upscalePending } from './upscale';

export interface MatchStatus {
  running: boolean;
  done: number;
  total: number;
  error?: string;
}

let status: MatchStatus = { running: false, done: 0, total: 0 };
const listeners = new Set<(s: MatchStatus) => void>();
export function onMatchStatus(fn: (s: MatchStatus) => void) {
  listeners.add(fn);
  fn(status);
  return () => void listeners.delete(fn);
}
function set(s: MatchStatus) {
  status = s;
  listeners.forEach((fn) => fn(s));
}

let running: Promise<void> | null = null;

/** Check whatever hasn't been checked yet. With redo, check everything again from scratch. */
export function runMatching({ redo = false } = {}): Promise<void> {
  if (running) return running;
  running = (async () => {
    const db = await loadDb();
    const guestJobs = db.guests.filter((g) => g.selfieKey && (redo || !g.embedding));
    const photoJobs = db.photos.filter((p) => p.checkFaces && !upscalePending(p) && (redo || !p.faces));
    const total = guestJobs.length + photoJobs.length;
    if (!total) return;
    await loadFaceMath();
    let done = 0;
    set({ running: true, done, total });
    try {
      for (const g of guestJobs) {
        const faces = await findFaces(g.selfieKey!);
        await mutate((d) => {
          const x = d.guests.find((y) => y.id === g.id);
          if (x) {
            x.embedding = faces[0]?.embedding;
            if (redo) x.refs = undefined;
          }
        });
        set({ running: true, done: ++done, total });
      }
      // Guests' selfies may have changed: re-match photos already checked.
      if (guestJobs.length) {
        await mutate((d) => {
          for (const p of d.photos) if (p.faces) p.people = matchPeople(p, d.guests);
        });
      }
      for (const p of photoJobs) {
        const faces = await findFaces(p.key);
        await mutate((d) => {
          const x = d.photos.find((y) => y.id === p.id);
          if (!x) return;
          x.faces = faces;
          x.people = matchPeople(x, d.guests);
          learnFrom(x, d.guests);
        });
        set({ running: true, done: ++done, total });
      }
      // What was learned along the way can find guests in photos checked earlier.
      await rematchAll();
      set({ running: false, done, total });
    } catch (e) {
      set({ running: false, done, total, error: e instanceof Error ? e.message : String(e) });
    }
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Match every checked photo again, e.g. after a guest opts in with a new selfie. */
export async function rematchAll(): Promise<void> {
  await loadFaceMath();
  await mutate((d) => {
    // Two passes: learn from strong matches, then match everything with what was learned.
    for (const p of d.photos) if (p.faces) { p.people = matchPeople(p, d.guests); learnFrom(p, d.guests); }
    for (const p of d.photos) if (p.faces) p.people = matchPeople(p, d.guests);
  });
}

/** Upscale small added photos first, then check faces, so matching sees the upscaled file. */
export async function processPhotos(): Promise<void> {
  const matching = runMatching();
  await runUpscaling();
  // Matching may have been busy when an upscaled photo finished: run it again for those.
  await matching;
  await runMatching();
}
