// Who is in a photo: compares the photo's faces with every guest's reference
// faces and gives each face to at most one guest. The similarity math runs in
// batches through faceMath.ts (Rust/WebAssembly with a JavaScript fallback).
//
// No DOM, Vite or React here, so Node can run it for tests and benchmarks.

import type { Face, Guest, Person, Photo } from './types.ts';
import { normalizedMatrix, scores, type Matrix } from './faceMath.ts';

/** Two faces at or above this similarity are treated as the same person. Tuned on the demo's photos. */
export const MATCH_THRESHOLD = 0.5;
/** A match this strong is certain enough to teach the matcher another view of the guest's face. */
export const LEARN_THRESHOLD = 0.75;
export const MAX_REFS = 6;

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

/** How alike a face is to a guest: the best score against any of their reference faces, never counting one learned from this same photo. */
export function guestScore(g: Guest, embedding: number[], photoId?: string): number {
  let best = g.embedding ? similarity(g.embedding, embedding) : 0;
  for (const r of g.refs ?? []) if (!photoId || r.photoId !== photoId) best = Math.max(best, similarity(r.embedding, embedding));
  return best;
}

/**
 * Every guest's reference faces as one normalized matrix: a row for each selfie
 * and each learned view. Built once and reused while the guests' faces stay the
 * same, so matching a photo scores all its faces against all guests in one call.
 */
interface GuestIndex {
  m: Matrix;
  vecs: number[][];
  rows: { guestId: string; photoId?: string }[];
}

let cached: GuestIndex | null = null;
/** Normalized copies of embeddings already seen, so adding one learned view doesn't redo the rest. */
const unit = new WeakMap<number[], Float32Array>();

function indexFor(guests: Guest[]): GuestIndex | null {
  const vecs: number[][] = [];
  const rows: GuestIndex['rows'] = [];
  for (const g of guests) {
    if (!g.embedding) continue;
    vecs.push(g.embedding);
    rows.push({ guestId: g.id });
    for (const r of g.refs ?? []) {
      vecs.push(r.embedding);
      rows.push({ guestId: g.id, photoId: r.photoId });
    }
  }
  if (!vecs.length) return null;
  if (
    cached &&
    cached.vecs.length === vecs.length &&
    vecs.every((v, i) => v === cached!.vecs[i] && rows[i].guestId === cached!.rows[i].guestId && rows[i].photoId === cached!.rows[i].photoId)
  ) {
    return cached;
  }
  const dim = vecs[0].length;
  if (!dim || vecs.some((v) => v.length !== dim)) return null;
  const data = new Float32Array(vecs.length * dim);
  vecs.forEach((v, i) => {
    let u = unit.get(v);
    if (!u) {
      u = normalizedMatrix([v], dim).data;
      unit.set(v, u);
    }
    data.set(u, i * dim);
  });
  cached = { m: { data, rows: vecs.length, dim }, vecs, rows };
  return cached;
}

/** For each guest, their best score against each face in the photo. Falls back to one pair at a time if the descriptions differ in length. */
function bestScores(photo: Photo, faces: Face[], guests: Guest[], skip: Set<string>): Map<string, number[]> {
  const best = new Map<string, number[]>();
  const idx = indexFor(guests);
  if (!idx || faces.some((f) => f.embedding.length !== idx.m.dim)) {
    for (const g of guests) {
      if (!g.embedding || skip.has(g.id)) continue;
      best.set(g.id, faces.map((f) => guestScore(g, f.embedding, photo.id)));
    }
    return best;
  }
  const nf = faces.length;
  const s = scores(idx.m, normalizedMatrix(faces.map((f) => f.embedding), idx.m.dim));
  idx.rows.forEach((r, i) => {
    if (skip.has(r.guestId) || (r.photoId && r.photoId === photo.id)) return;
    let b = best.get(r.guestId);
    if (!b) best.set(r.guestId, (b = new Array<number>(nf).fill(0)));
    for (let j = 0; j < nf; j++) b[j] = Math.max(b[j], s[i * nf + j]);
  });
  return best;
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
  if (faces.length) {
    const best = bestScores(photo, faces, guests, new Set(tags.map((t) => t.guestId)));
    for (const [guestId, perFace] of best) {
      perFace.forEach((score, j) => {
        if (score >= MATCH_THRESHOLD) pairs.push({ guestId, face: faces[j], score });
      });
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
