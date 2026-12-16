// A synthetic event for face-matching tests and benchmarks: guests with a
// selfie and learned views, and photos whose faces are noisy copies of some
// guests' faces (plus strangers), as 1024-number descriptions like Human's.

export const DIM = 1024;

export function rng(seed) {
  let s = seed >>> 0 || 1;
  const u = () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0), (s + 0.5) / 4294967296);
  return () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
}

const jitter = (v, amount, g) => v.map((x) => x + amount * g());

/** guests × (1 + refs) reference faces; photos × facesPerPhoto faces. */
export function makeEvent({ guests = 200, refs = 6, photos = 500, facesPerPhoto = 3, seed = 7 } = {}) {
  const g = rng(seed);
  const ids = Array.from({ length: guests }, () => Array.from({ length: DIM }, g));
  const gs = ids.map((id, i) => ({
    id: `g${i}`,
    embedding: jitter(id, 0.6, g),
    refs: Array.from({ length: refs }, (_, r) => ({ embedding: jitter(id, 0.7, g), photoId: `p${(i * 7 + r) % photos}` })),
  }));
  const ps = Array.from({ length: photos }, (_, p) => ({
    id: `p${p}`,
    people: p % 9 === 0 ? [{ guestId: `g${p % guests}`, face: [0, 0, 1, 1], source: 'tag' }] : [],
    faces: Array.from({ length: facesPerPhoto }, (_, f) => {
      const who = (p * 3 + f * 11) % (guests + 40); // some faces are strangers
      const base = who < guests ? ids[who] : Array.from({ length: DIM }, g);
      return { box: [f, p, 10, 10], embedding: jitter(base, 0.5 + 0.25 * f, g) };
    }),
  }));
  return { guests: gs, photos: ps };
}

/** FoundFrame's matcher before this change, kept as the reference: one cosine at a time, in JavaScript doubles. */
export function similarity(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length && i < b.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}
function guestScore(g, e, photoId) {
  let best = g.embedding ? similarity(g.embedding, e) : 0;
  for (const r of g.refs ?? []) if (!photoId || r.photoId !== photoId) best = Math.max(best, similarity(r.embedding, e));
  return best;
}
export function matchPeopleBefore(photo, guests) {
  const tags = photo.people.filter((p) => p.source !== 'match');
  const faces = photo.faces ?? [];
  const pairs = [];
  for (const g of guests) {
    if (!g.embedding || tags.some((t) => t.guestId === g.id)) continue;
    for (const face of faces) {
      const score = guestScore(g, face.embedding, photo.id);
      if (score >= 0.5) pairs.push({ guestId: g.id, face, score });
    }
  }
  pairs.sort((a, b) => b.score - a.score);
  const usedFaces = new Set(), usedGuests = new Set(), matches = [];
  for (const p of pairs) {
    if (usedFaces.has(p.face) || usedGuests.has(p.guestId)) continue;
    usedFaces.add(p.face);
    usedGuests.add(p.guestId);
    matches.push({ guestId: p.guestId, face: p.face.box, source: 'match', score: Math.round(p.score * 100) / 100 });
  }
  return [...tags, ...matches];
}
