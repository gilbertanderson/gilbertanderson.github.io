// The page side of the image pipeline: builds an event's branding overlay,
// sends requests to the image worker (or draws on the page where workers
// can't use OffscreenCanvas), and hands out object URLs for <img>.

import { useEffect, useState } from 'react';
import { idbGet } from './idb';
import { fillWithText } from './color';
import { decodeRequest, encodeRequest, type ImageRequest, type Overlay } from './imgRequest';
import type { EventRec } from './types';

export * from './imgRequest';

const SHORT_DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** The overlay printed on an event's delivered photos, or none. */
export function overlayFor(event: EventRec): Overlay | undefined {
  const b = event.brand;
  if (b.frame === 'none') return undefined;
  const { fill, text } = fillWithText(b.accent);
  return {
    style: b.frame,
    fill,
    text,
    title: event.name,
    sub: SHORT_DATE.format(new Date(`${event.date}T12:00:00Z`)),
    mark: b.mark.slice(0, 3).toUpperCase(),
  };
}


// ---- Rendering client -------------------------------------------------------

type Pending = { encoded: string; resolve: (b: Blob) => void; reject: (e: Error) => void };
let worker: Worker | null | undefined;
let seq = 0;
const pending = new Map<number, Pending>();

function canUseWorker() {
  return typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && 'convertToBlob' in OffscreenCanvas.prototype;
}

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  if (!canUseWorker()) return (worker = null);
  try {
    const w = new Worker(new URL('./imageHandler.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ id: number; blob?: Blob; error?: string }>) => {
      const p = pending.get(e.data.id);
      pending.delete(e.data.id);
      if (!p) return;
      if (e.data.blob) p.resolve(e.data.blob);
      else p.reject(new Error(e.data.error || 'The photo could not be drawn'));
    };
    // If the worker can't start, draw on the page instead.
    w.onerror = () => {
      worker = null;
      const retry = [...pending.values()];
      pending.clear();
      for (const p of retry) renderOnPage(p.encoded).then(p.resolve, p.reject);
    };
    worker = w;
  } catch {
    worker = null;
  }
  return worker;
}

async function renderOnPage(encoded: string): Promise<Blob> {
  const { renderRequest, pageSurface } = await import('./render');
  try {
    await document.fonts?.load('700 24px "Archivo Variable"');
  } catch {
    /* system font fallback */
  }
  return renderRequest(decodeRequest(encoded), (k) => idbGet<Blob>('blobs', k), pageSurface);
}

export function renderImage(encoded: string): Promise<Blob> {
  const w = getWorker();
  if (!w) return renderOnPage(encoded);
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { encoded, resolve, reject });
    w.postMessage({ id, encoded });
  });
}

/** The rendered file itself, for saving or sharing. */
export const imageBlob = (request: ImageRequest) => renderImage(encodeRequest(request));

// Object URLs for rendered images, shared by every <img> showing the same request.
const urls = new Map<string, Promise<string>>();
const MAX_URLS = 300;

export function imageUrl(request: ImageRequest): Promise<string> {
  const encoded = encodeRequest(request);
  let p = urls.get(encoded);
  if (!p) {
    p = renderImage(encoded).then((b) => URL.createObjectURL(b));
    p.catch(() => urls.delete(encoded));
    urls.set(encoded, p);
    if (urls.size > MAX_URLS) {
      const [oldest, op] = urls.entries().next().value as [string, Promise<string>];
      urls.delete(oldest);
      op.then((u) => setTimeout(() => URL.revokeObjectURL(u), 30_000), () => undefined);
    }
  }
  return p;
}

export function clearImageUrls() {
  for (const p of urls.values()) p.then((u) => URL.revokeObjectURL(u), () => undefined);
  urls.clear();
}

export function useImage(request: ImageRequest | null): { src?: string; failed: boolean } {
  const encoded = request ? encodeRequest(request) : null;
  const [state, setState] = useState<{ encoded: string | null; src?: string; failed: boolean }>({ encoded: null, failed: false });
  useEffect(() => {
    if (!encoded || !request) return;
    let alive = true;
    imageUrl(request).then(
      (src) => alive && setState({ encoded, src, failed: false }),
      () => alive && setState({ encoded, failed: true }),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encoded]);
  return state.encoded === encoded ? { src: state.src, failed: state.failed } : { failed: false };
}
