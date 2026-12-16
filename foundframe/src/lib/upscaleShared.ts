// Shared by the page and the upscaling worker. No DOM or React here.

/** The model upscales 4x: 64 px tiles in, 256 px tiles out. */
export const SCALE = 4;
export const TILE = 64;
/** Neighbouring tiles overlap by this much (input pixels) and are feathered together. */
export const OVERLAP = 8;
export const MODEL_CACHE = 'foundframe-models-v1';

/** Photos whose long edge is under this are upscaled when they're added. */
export const UPSCALE_BELOW = 1600;
/** The model works on at most this long an edge (input pixels), which keeps a photo to about 100 tiles. */
export const WORK_EDGE = 600;
/** Without WebGPU, the model runs on one CPU thread (about a minute a tile), so it works on a smaller copy: about 12 tiles. */
export const CPU_WORK_EDGE = 192;
/** Upscaled photos are kept at most this size, the same as any added photo. */
export const MAX_EDGE = 2400;

export interface UpscaleRequest {
  id: number;
  key: string;
  workEdge: number;
  cpuWorkEdge: number;
  maxEdge: number;
  /** Folder holding the model's manifest.json and parts. */
  modelBase: string;
}

export interface UpscaleProgress {
  phase: 'download' | 'prepare' | 'upscale';
  done: number;
  total: number;
  backend?: 'webgpu' | 'wasm';
  msLeft?: number;
}

export interface UpscaleResult {
  blob: Blob;
  w: number;
  h: number;
  backend: 'webgpu' | 'wasm';
  ms: number;
}

/** Why a photo was left as added: too big for this device's working size, or no WebGPU (the CPU works on a much smaller copy). */
export type SkipReason = 'no-webgpu' | 'large';

export type UpscaleReply = { id: number; progress?: UpscaleProgress; result?: UpscaleResult; skipped?: SkipReason; error?: string };

/** Tile starts along one side: every (TILE - OVERLAP) px, with the last tile flush to the edge. */
export function tileStarts(size: number): number[] {
  if (size <= TILE) return [0];
  const out: number[] = [];
  for (let x = 0; x + TILE < size; x += TILE - OVERLAP) out.push(x);
  out.push(size - TILE);
  return out;
}

/** Whether a photo this size gets upscaled when it's added. */
export const needsUpscale = (w: number, h: number) => Math.max(w, h) < UPSCALE_BELOW;
