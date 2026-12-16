// The page side of face matching: sends photos to the face worker and loads the
// Rust/WebAssembly similarity module. Deciding who is in a photo is in faceMatch.ts.

import type { Face } from './types';
import { useWasm } from './faceMath';
import wasmUrl from '../wasm/facematch.wasm?url';

export { MATCH_THRESHOLD, LEARN_THRESHOLD, MAX_REFS, similarity, guestScore, matchPeople, learnFrom } from './faceMatch';

let mathReady: Promise<boolean> | null = null;
/**
 * Load the Rust/WebAssembly similarity module once. Matching works before (and
 * without) it, in JavaScript; this only makes it faster. Never rejects.
 */
export function loadFaceMath(): Promise<boolean> {
  if (!mathReady) {
    mathReady = typeof WebAssembly === 'object'
      ? fetch(wasmUrl)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
          .then((b) => useWasm(b), () => false)
      : Promise.resolve(false);
  }
  return mathReady;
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
