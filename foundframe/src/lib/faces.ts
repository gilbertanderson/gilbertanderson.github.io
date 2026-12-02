// The page side of face matching: sends photos to the face worker, compares
// face descriptions, and decides who is in each photo.

import type { Face, Guest, Person, Photo } from './types';

/** Two faces at or above this similarity are treated as the same person. Tuned on the demo's photos. */
export const MATCH_THRESHOLD = 0.5;

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, { resolve: (f: Face[]) => void; reject: (e: Error) => void }>();

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./faces.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; faces?: Face[]; error?: string }>) => {
      const p = pending.get(e.data.id);
      pending.delete(e.data.id);
      if (!p) return;
      if (e.data.faces) p.resolve(e.data.faces);
      else p.reject(new Error(e.data.error || 'Face check failed'));
    };
    worker.onerror = (e) => {
      for (const p of pending.values()) p.reject(new Error(e.message || 'The face checker could not start'));
      pending.clear();
      worker = null;
    };
  }
  return worker;
}

/** Faces in a stored photo, largest first. */
export function findFaces(key: string): Promise<Face[]> {
  const w = getWorker();
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    w.postMessage({ id, key });
  }).then((faces) => (faces as Face[]).sort((a, b) => b.box[2] * b.box[3] - a.box[2] * a.box[3]));
}

/** Cosine similarity of two face descriptions, 0 to 1 for these embeddings. */
export function similarity(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length && i < b.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/**
 * Who the matcher finds in a photo: each guest with a selfie is matched to the
 * face most like it, if it clears the threshold, and each face goes to at most
 * one guest (the closest). Hand tags are kept as they are.
 */
export function matchPeople(photo: Photo, guests: Guest[]): Person[] {
  const tags = photo.people.filter((p) => p.source !== 'match');
  const faces = photo.faces ?? [];
  const pairs: { guestId: string; face: Face; score: number }[] = [];
  for (const g of guests) {
    if (!g.embedding || tags.some((t) => t.guestId === g.id)) continue;
    for (const face of faces) {
      const score = similarity(g.embedding, face.embedding);
      if (score >= MATCH_THRESHOLD) pairs.push({ guestId: g.id, face, score });
    }
  }
  pairs.sort((a, b) => b.score - a.score);
  const usedFaces = new Set<Face>();
  const usedGuests = new Set<string>();
  const matches: Person[] = [];
  for (const p of pairs) {
    if (usedFaces.has(p.face) || usedGuests.has(p.guestId)) continue;
    usedFaces.add(p.face);
    usedGuests.add(p.guestId);
    matches.push({ guestId: p.guestId, face: p.face.box, source: 'match', score: Math.round(p.score * 100) / 100 });
  }
  return [...tags, ...matches];
}
