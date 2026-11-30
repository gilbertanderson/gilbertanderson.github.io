// Read-only questions about the demo database.

import type { Box, Db, Guest, Photo } from './types';

export const byFrame = (a: Photo, b: Photo) => a.n - b.n;

export const eventOf = (db: Db, id: string) => db.events.find((e) => e.id === id);
export const guestsOf = (db: Db, eventId: string) => db.guests.filter((g) => g.eventId === eventId);
export const photosOf = (db: Db, eventId: string) => db.photos.filter((p) => p.eventId === eventId).sort(byFrame);

export const isIn = (p: Photo, guestId: string) => p.people.some((x) => x.guestId === guestId);
export const faceOf = (p: Photo, guestId: string): Box | undefined => p.people.find((x) => x.guestId === guestId)?.face;

/** The photos a guest is in: what their private gallery shows. */
export const photosWith = (db: Db, guestId: string) => db.photos.filter((p) => isIn(p, guestId)).sort(byFrame);

/** Highlights for a guest's gallery, leaving out ones already in their own photos. */
export const highlightsFor = (db: Db, eventId: string, guestId?: string) =>
  photosOf(db, eventId).filter((p) => p.highlight && !(guestId && isIn(p, guestId)));

export const guestByToken = (db: Db, eventId: string, token: string): Guest | undefined =>
  db.guests.find((g) => g.eventId === eventId && g.token === token);

/** The photo where a guest's face is largest, for their avatar. */
export function portraitOf(db: Db, guestId: string): { photo: Photo; face: Box } | undefined {
  let best: { photo: Photo; face: Box } | undefined;
  for (const photo of photosWith(db, guestId)) {
    const face = faceOf(photo, guestId)!;
    if (!best || face[2] * face[3] > best.face[2] * best.face[3]) best = { photo, face };
  }
  return best;
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;
export const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');

export const galleryPath = (g: Guest) => `/g/${g.eventId}/${g.token}`;
