/// <reference lib="webworker" />
// Diffusion upscaling, on the device. Runs ResShift (a 4-step residual-shifting
// diffusion model for 4x real-world super-resolution) with ONNX Runtime Web:
// WebGPU where the browser has it, WebAssembly where it doesn't. The photo is
// cut into overlapping 64 px tiles; each tile is encoded, denoised in 4 steps
// from noise around the low-res latent, decoded at 256 px, and the tiles are
// feathered back together. Nothing leaves the browser.

import * as ort from 'onnxruntime-web/webgpu';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url';
import { idbGet } from './idb';
import { MODEL_CACHE, SCALE, TILE, OVERLAP, tileStarts, type UpscaleProgress, type UpscaleReply, type UpscaleRequest } from './upscaleShared';

declare const self: DedicatedWorkerGlobalScope;

ort.env.wasm.wasmPaths = { wasm: new URL(wasmUrl, self.location.href).href };
// GitHub Pages can't send the headers that SharedArrayBuffer needs, so WebAssembly runs on one thread.
ort.env.wasm.numThreads = 1;
// Keep ONNX Runtime's graph-optimizer notes out of the console.
ort.env.logLevel = 'error';
const OPTIONS = { logSeverityLevel: 3 as const };

interface Manifest {
  parts: string[];
  bytes: number;
}

let session: Promise<{ s: ort.InferenceSession; backend: 'webgpu' | 'wasm' }> | null = null;

const post = (m: UpscaleReply) => self.postMessage(m);
const progress = (id: number, p: UpscaleProgress) => post({ id, progress: p });

/** Fetch the model in parts (each under GitHub Pages' size limits), keeping each part in Cache Storage. */
async function loadModel(base: string, id: number): Promise<Uint8Array> {
  const res = await fetch(`${base}manifest.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error("The upscaler model isn't available right now.");
  const m = (await res.json()) as Manifest;
  let cache: Cache | null = null;
  try {
    cache = await caches.open(MODEL_CACHE);
  } catch {
    cache = null;
  }
  const out = new Uint8Array(m.bytes);
  let offset = 0;
  for (const part of m.parts) {
    const url = new URL(part, new URL(base, self.location.href)).href;
    let r = await cache?.match(url);
    const fromCache = !!r;
    if (!r) {
      r = await fetch(url);
      if (!r.ok || !r.body) throw new Error("The upscaler model couldn't be downloaded.");
    }
    const reader = (fromCache ? r : r.clone()).body!.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      out.set(value, offset);
      offset += value.length;
      progress(id, { phase: 'download', done: offset, total: m.bytes });
    }
    if (!fromCache) await cache?.put(url, r).catch(() => undefined);
  }
  if (offset !== m.bytes) throw new Error('The upscaler model download was incomplete.');
  return out;
}

let gpuCheck: Promise<boolean> | null = null;
/** Whether this browser can run the model on the GPU. Checked before anything is downloaded. */
function hasWebGpu(): Promise<boolean> {
  if (!gpuCheck) {
    const gpu = (navigator as unknown as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    gpuCheck = gpu ? gpu.requestAdapter().then((a) => !!a, () => false) : Promise.resolve(false);
  }
  return gpuCheck;
}

function getSession(base: string, id: number) {
  if (!session) {
    session = (async () => {
      const bytes = await loadModel(base, id);
      progress(id, { phase: 'prepare', done: 0, total: 1 });
      if (await hasWebGpu()) {
        try {
          return { s: await ort.InferenceSession.create(bytes, { ...OPTIONS, executionProviders: ['webgpu'] }), backend: 'webgpu' as const };
        } catch {
          /* fall back to WebAssembly */
        }
      }
      return { s: await ort.InferenceSession.create(bytes, { ...OPTIONS, executionProviders: ['wasm'] }), backend: 'wasm' as const };
    })();
    session.catch(() => (session = null));
  }
  return session;
}

/** A small seeded random source, so the same photo always upscales the same way. */
function gaussian(seed: number) {
  let s = seed >>> 0 || 1;
  const u = () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0), (s + 0.5) / 4294967296);
  return () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
}

/** Feathering weight across a tile: ramps over the overlap, 1 in the middle. */
function ramp(i: number, n: number, ov: number) {
  const e = Math.min(i + 0.5, n - i - 0.5);
  return Math.min(1, Math.max(0.02, e / ov));
}

async function upscale(req: UpscaleRequest) {
  const { id, key, maxEdge, modelBase } = req;
  const blob = await idbGet<Blob>('blobs', key);
  if (!blob) throw new Error('Photo not found');
  // On the CPU each tile takes far longer, so the model works on a smaller copy.
  const gpu = await hasWebGpu();
  const workEdge = gpu ? req.workEdge : req.cpuWorkEdge;
  const bmp = await createImageBitmap(blob);
  const long = Math.max(bmp.width, bmp.height);
  // Upscale only when the result would be clearly bigger than the photo as added.
  if (Math.min(SCALE * Math.min(long, workEdge), maxEdge) < long * 1.25) {
    bmp.close();
    post({ id, skipped: gpu ? 'large' : 'no-webgpu' });
    return;
  }
  const { s, backend } = await getSession(modelBase, id);
  const k = Math.min(1, workEdge / long);
  const w = Math.max(1, Math.round(bmp.width * k));
  const h = Math.max(1, Math.round(bmp.height * k));
  // Work on at least one full tile; small photos are padded by repeating their edges.
  const W = Math.max(TILE, w);
  const H = Math.max(TILE, h);
  const c = new OffscreenCanvas(W, H);
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, w, h);
  if (W > w) ctx.drawImage(c, w - 1, 0, 1, h, w, 0, W - w, h);
  if (H > h) ctx.drawImage(c, 0, h - 1, W, 1, 0, h, W, H - h);
  bmp.close();
  const px = ctx.getImageData(0, 0, W, H).data;

  const OW = W * SCALE;
  const OH = H * SCALE;
  const acc = new Float32Array(OW * OH * 3);
  const wsum = new Float32Array(OW * OH);
  const xs = tileStarts(W);
  const ys = tileStarts(H);
  const total = xs.length * ys.length;
  const T = TILE * SCALE;
  const OV = OVERLAP * SCALE;
  const win = new Float32Array(T);
  for (let i = 0; i < T; i++) win[i] = ramp(i, T, OV);
  const rand = gaussian(blob.size ^ (w * 73856093) ^ (h * 19349663));
  const plane = TILE * TILE;
  const started = performance.now();
  let done = 0;
  progress(id, { phase: 'upscale', done, total, backend });

  for (const ty of ys) {
    for (const tx of xs) {
      const lq = new Float32Array(3 * plane);
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const p = ((ty + y) * W + tx + x) * 4;
          const q = y * TILE + x;
          lq[q] = px[p] / 255;
          lq[plane + q] = px[p + 1] / 255;
          lq[2 * plane + q] = px[p + 2] / 255;
        }
      }
      const feeds: Record<string, ort.Tensor> = { lq: new ort.Tensor('float32', lq, [1, 3, TILE, TILE]) };
      for (const n of ['n0', 'n1', 'n2', 'n3']) {
        const noise = new Float32Array(3 * plane);
        for (let i = 0; i < noise.length; i++) noise[i] = rand();
        feeds[n] = new ort.Tensor('float32', noise, [1, 3, TILE, TILE]);
      }
      const out = await s.run(feeds);
      const sr = (await out.sr.getData()) as Float32Array;
      const tp = T * T;
      const ox = tx * SCALE;
      const oy = ty * SCALE;
      for (let y = 0; y < T; y++) {
        const wy = ys.length > 1 ? win[y] : 1;
        for (let x = 0; x < T; x++) {
          const wt = wy * (xs.length > 1 ? win[x] : 1);
          const o = (oy + y) * OW + ox + x;
          const q = y * T + x;
          acc[o * 3] += sr[q] * wt;
          acc[o * 3 + 1] += sr[tp + q] * wt;
          acc[o * 3 + 2] += sr[2 * tp + q] * wt;
          wsum[o] += wt;
        }
      }
      for (const t of Object.values(out)) t.dispose?.();
      done++;
      const elapsed = performance.now() - started;
      progress(id, { phase: 'upscale', done, total, backend, msLeft: (elapsed / done) * (total - done) });
    }
  }

  // Put the tiles together, crop the padding off, and fit the result to the delivery size.
  const full = new ImageData(OW, OH);
  for (let i = 0; i < OW * OH; i++) {
    const wt = wsum[i] || 1;
    full.data[i * 4] = Math.round(Math.min(1, Math.max(0, acc[i * 3] / wt)) * 255);
    full.data[i * 4 + 1] = Math.round(Math.min(1, Math.max(0, acc[i * 3 + 1] / wt)) * 255);
    full.data[i * 4 + 2] = Math.round(Math.min(1, Math.max(0, acc[i * 3 + 2] / wt)) * 255);
    full.data[i * 4 + 3] = 255;
  }
  const big = new OffscreenCanvas(OW, OH);
  big.getContext('2d')!.putImageData(full, 0, 0);
  const cw = w * SCALE;
  const ch = h * SCALE;
  const f = Math.min(1, maxEdge / Math.max(cw, ch));
  const fw = Math.round(cw * f);
  const fh = Math.round(ch * f);
  const fin = new OffscreenCanvas(fw, fh);
  const fctx = fin.getContext('2d')!;
  fctx.imageSmoothingQuality = 'high';
  fctx.drawImage(big, 0, 0, cw, ch, 0, 0, fw, fh);
  const result = await fin.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
  post({ id, result: { blob: result, w: fw, h: fh, backend, ms: Math.round(performance.now() - started) } });
}

self.onmessage = async (e: MessageEvent<UpscaleRequest>) => {
  try {
    await upscale(e.data);
  } catch (err) {
    post({ id: e.data.id, error: err instanceof Error ? err.message : String(err) });
  }
};
