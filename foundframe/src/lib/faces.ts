// The page side of face matching: sends photos to the face worker, compares
// face descriptions, and decides who is in each photo.

import type { Face, Guest, Person, Photo } from './types';

/** Two faces at or above this similarity are treated as the same person. Tuned on the demo's photos. */
export const MATCH_THRESHOLD = 0.5;
/** A match this strong is certain enough to teach the matcher another view of the guest's face. */
export const LEARN_THRESHOLD = 0.75;
export const MAX_REFS = 6;

/** How alike a face is to a guest: the best score against any of their reference faces, never counting one learned from this same photo. */
export function guestScore(g: Guest, embedding: number[], photoId?: string): number {
  let best = g.embedding ? similarity(g.embedding, embedding) : 0;
  for (const r of g.refs ?? []) if (!photoId || r.photoId !== photoId) best = Math.max(best, similarity(r.embedding, embedding));
  return best;
}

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
      const score = guestScore(g, face.embedding, photo.id);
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

/** Faces from this photo that matched strongly enough to become extra references. */
export function learnFrom(photo: Photo, guests: Guest[]): void {
  for (const p of photo.people) {
    if (p.source !== 'match' || (p.score ?? 0) < LEARN_THRESHOLD) continue;
    const g = guests.find((x) => x.id === p.guestId);
    const face = photo.faces?.find((f) => f.box.join() === p.face.join());
    if (!g || !face) continue;
    const refs = (g.refs ?? []).filter((r) => r.photoId !== photo.id);
    g.refs = [...refs, { embedding: face.embedding, photoId: photo.id }].slice(-MAX_REFS);
  }
}
