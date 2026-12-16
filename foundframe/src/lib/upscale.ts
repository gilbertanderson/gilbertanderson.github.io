// The page side of diffusion upscaling: small photos the studio adds are sent
// to the upscaling worker one at a time, before face matching looks at them.
// The upscaled file replaces the photo (face boxes are scaled to match) and the
// file as added is kept beside it, so the studio can compare the two.

import { idbPut } from './idb';
import { loadDb, mutate } from './store';
import type { Box, Photo } from './types';
import { CPU_WORK_EDGE, MAX_EDGE, WORK_EDGE, type SkipReason, type UpscaleProgress, type UpscaleReply, type UpscaleResult } from './upscaleShared';

export * from './upscaleShared';

export interface UpscaleStatus {
  running: boolean;
  /** Photos finished, and photos in this run. */
  done: number;
  total: number;
  /** The photo being upscaled now, and how far along it is. */
  frame?: number;
  step?: UpscaleProgress;
  error?: string;
}

let status: UpscaleStatus = { running: false, done: 0, total: 0 };
const listeners = new Set<(s: UpscaleStatus) => void>();
export function onUpscaleStatus(fn: (s: UpscaleStatus) => void) {
  listeners.add(fn);
  fn(status);
  return () => void listeners.delete(fn);
}
function set(s: UpscaleStatus) {
  status = s;
  listeners.forEach((fn) => fn(s));
}

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, { resolve: (r: UpscaleResult | SkipReason) => void; reject: (e: Error) => void; onProgress: (p: UpscaleProgress) => void }>();

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./upscale.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<UpscaleReply>) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      if (e.data.progress) return p.onProgress(e.data.progress);
      pending.delete(e.data.id);
      if (e.data.result) p.resolve(e.data.result);
      else if (e.data.skipped) p.resolve(e.data.skipped);
      else p.reject(new Error(e.data.error || 'Upscaling failed'));
    };
    worker.onerror = (e) => {
      for (const p of pending.values()) p.reject(new Error(e.message || 'The upscaler could not start'));
      pending.clear();
      worker = null;
    };
  }
  return worker;
}

export const modelBase = () => `${import.meta.env.BASE_URL}models/resshift/`;

function upscaleFile(key: string, onProgress: (p: UpscaleProgress) => void): Promise<UpscaleResult | SkipReason> {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject, onProgress });
    getWorker().postMessage({ id, key, workEdge: WORK_EDGE, cpuWorkEdge: CPU_WORK_EDGE, maxEdge: MAX_EDGE, modelBase: new URL(modelBase(), location.href).href });
  });
}

const scaleBox = (b: Box, k: number): Box => [b[0] * k, b[1] * k, b[2] * k, b[3] * k];

/** Point a photo at its upscaled file, scaling everything measured in its pixels. */
export function applyUpscale(p: Photo, key: string, r: Pick<UpscaleResult, 'w' | 'h' | 'backend' | 'ms'>) {
  const k = r.w / p.w;
  p.upscale = { state: 'done', from: p.upscale?.from ?? [p.w, p.h], originalKey: p.upscale?.originalKey ?? p.key, backend: r.backend, ms: r.ms };
  p.key = key;
  p.w = r.w;
  p.h = r.h;
  p.people = p.people.map((x) => ({ ...x, face: scaleBox(x.face, k) }));
  if (p.faces) p.faces = p.faces.map((f) => ({ ...f, box: scaleBox(f.box, k) }));
}

let running: Promise<void> | null = null;

/** Only one open tab upscales at a time; the others see its results as they land. */
function withLock(fn: () => Promise<void>): Promise<void> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  if (!locks) return fn();
  return locks.request('foundframe-upscale', { ifAvailable: true }, (lock) => (lock ? fn() : undefined));
}

/** Upscale every photo waiting for it. Photos left mid-way by a closed tab start again. */
export function runUpscaling(): Promise<void> {
  if (running) return running;
  running = withLock(async () => {
    const db = await loadDb();
    const jobs = db.photos.filter((p) => p.upscale && (p.upscale.state === 'queued' || p.upscale.state === 'running'));
    if (!jobs.length) return;
    let done = 0;
    const total = jobs.length;
    set({ running: true, done, total });
    let lastError: string | undefined;
    for (const job of jobs) {
      await mutate((d) => {
        const x = d.photos.find((y) => y.id === job.id);
        if (x?.upscale) x.upscale.state = 'running';
      });
      try {
        const r = await upscaleFile(job.key, (step) => set({ running: true, done, total, frame: job.n, step }));
        if (typeof r === 'string') {
          await mutate((d) => {
            const x = d.photos.find((y) => y.id === job.id);
            if (x?.upscale) Object.assign(x.upscale, { state: 'skipped', skipped: r });
          });
          set({ running: true, done: ++done, total });
          continue;
        }
        const key = `events/${job.eventId}/photos/upscaled/${job.id}.jpg`;
        await idbPut('blobs', key, r.blob);
        await mutate((d) => {
          const x = d.photos.find((y) => y.id === job.id);
          if (x) applyUpscale(x, key, r);
        });
      } catch (e) {
        lastError = e instanceof Error ? e.message : String(e);
        await mutate((d) => {
          const x = d.photos.find((y) => y.id === job.id);
          if (x?.upscale) Object.assign(x.upscale, { state: 'failed', error: lastError });
        });
      }
      set({ running: true, done: ++done, total });
    }
    set({ running: false, done, total, error: lastError });
  }).finally(() => {
    running = null;
  });
  return running;
}

/** Waiting for, or in the middle of, upscaling: face matching leaves these until they're done. */
export const upscalePending = (p: Photo) => p.upscale?.state === 'queued' || p.upscale?.state === 'running';
