// The number crunching behind face matching: cosine similarity between many
// 1024-number face descriptions at once. Runs in Rust compiled to WebAssembly
// with SIMD (rust/facematch, built to src/wasm/facematch.wasm) when the browser
// can load it, and in the plain JavaScript below when it can't. Both give the
// same scores to within float rounding (about 1e-6).
//
// No DOM, Vite or React here, so Node can run it for tests and benchmarks.

/** A row-major matrix of face descriptions: `rows` rows of `dim` numbers. */
export interface Matrix {
  data: Float32Array;
  rows: number;
  dim: number;
}

interface Exports {
  memory: WebAssembly.Memory;
  alloc_f32(n: number): number;
  mark(): number;
  release(to: number): void;
  score_matrix(a: number, na: number, b: number, nb: number, dim: number, out: number): void;
}

let wasm: Exports | null = null;
/** The matrix whose rows are already in WebAssembly memory, so repeated scoring against it copies only the other side. */
let resident: { m: Matrix; ptr: number } | null = null;

export type Backend = 'wasm' | 'js';
export const backend = (): Backend => (wasm ? 'wasm' : 'js');

/** Start using the WebAssembly module. Returns false (and keeps JavaScript) if it can't be loaded, e.g. no SIMD support. */
export async function useWasm(bytes: BufferSource): Promise<boolean> {
  try {
    const { instance } = await WebAssembly.instantiate(bytes, {});
    wasm = instance.exports as unknown as Exports;
    resident = null;
    return true;
  } catch {
    wasm = null;
    return false;
  }
}

/** Back to JavaScript only (tests and benchmarks). */
export function useJs() {
  wasm = null;
  resident = null;
}

/** Pack vectors into a matrix scaled to unit length, so a dot product is a cosine similarity. All-zero vectors stay zero. */
export function normalizedMatrix(vectors: ArrayLike<number>[], dim: number): Matrix {
  const data = new Float32Array(vectors.length * dim);
  vectors.forEach((v, i) => data.set(v.length === dim ? v : Array.from(v).slice(0, dim), i * dim));
  const m = { data, rows: vectors.length, dim };
  normalizeJs(m);
  return m;
}

function normalizeJs(m: Matrix) {
  const { data, rows, dim } = m;
  for (let r = 0; r < rows; r++) {
    const o = r * dim;
    let n = 0;
    for (let i = 0; i < dim; i++) n += data[o + i] * data[o + i];
    if (n > 0) {
      const k = 1 / Math.sqrt(n);
      for (let i = 0; i < dim; i++) data[o + i] *= k;
    }
  }
}

/** Dot products of every row of `a` with every row of `b`: an a.rows × b.rows matrix. With normalized rows, these are cosine similarities. */
export function scores(a: Matrix, b: Matrix): Float32Array {
  if (a.dim !== b.dim) throw new Error('Face descriptions differ in length');
  if (wasm && a.rows && b.rows) {
    try {
      return scoresWasm(wasm, a, b);
    } catch {
      // Out of memory or similar: JavaScript still gets the answer.
      useJs();
    }
  }
  return scoresJs(a, b);
}

export function scoresJs(a: Matrix, b: Matrix): Float32Array {
  const { dim } = a;
  const out = new Float32Array(a.rows * b.rows);
  const A = a.data;
  const B = b.data;
  for (let i = 0; i < a.rows; i++) {
    const ao = i * dim;
    for (let j = 0; j < b.rows; j++) {
      const bo = j * dim;
      let s0 = 0, s1 = 0, s2 = 0, s3 = 0;
      let k = 0;
      for (; k + 4 <= dim; k += 4) {
        s0 += A[ao + k] * B[bo + k];
        s1 += A[ao + k + 1] * B[bo + k + 1];
        s2 += A[ao + k + 2] * B[bo + k + 2];
        s3 += A[ao + k + 3] * B[bo + k + 3];
      }
      let s = s0 + s1 + s2 + s3;
      for (; k < dim; k++) s += A[ao + k] * B[bo + k];
      out[i * b.rows + j] = s;
    }
  }
  return out;
}

function scoresWasm(w: Exports, a: Matrix, b: Matrix): Float32Array {
  const { dim } = a;
  // Keep `a` (the guests' reference faces, the big side) in WebAssembly memory between calls.
  if (!resident || resident.m !== a) {
    w.release(0);
    resident = null;
    const ptr = w.alloc_f32(a.rows * dim);
    if (!ptr) throw new Error('No memory');
    new Float32Array(w.memory.buffer, ptr, a.rows * dim).set(a.data);
    resident = { m: a, ptr };
  }
  // Everything after the resident matrix is scratch, given back once the scores are copied out.
  const scratch = w.mark();
  const bp = w.alloc_f32(b.rows * dim);
  const op = w.alloc_f32(a.rows * b.rows);
  if (!bp || !op) {
    w.release(scratch);
    throw new Error('No memory');
  }
  new Float32Array(w.memory.buffer, bp, b.rows * dim).set(b.data);
  w.score_matrix(resident.ptr, a.rows, bp, b.rows, dim, op);
  const out = new Float32Array(w.memory.buffer, op, a.rows * b.rows).slice();
  w.release(scratch);
  return out;
}
