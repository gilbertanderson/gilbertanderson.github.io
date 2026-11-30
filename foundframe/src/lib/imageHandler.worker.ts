/// <reference lib="webworker" />
// The demo's image handler. Takes an encoded request, returns a JPEG. Results
// are kept in Cache Storage under the request's path, so a photo is drawn once
// per size and branding, the way a CDN would cache it.

import fontUrl from '@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2?url';
import { idbGet } from './idb';
import { decodeRequest, IMAGE_CACHE } from './imgRequest';
import { offscreenSurface, renderRequest } from './render';

declare const self: DedicatedWorkerGlobalScope;

let fontReady: Promise<void> | null = null;
function loadFont() {
  if (!fontReady) {
    fontReady = (async () => {
      try {
        const face = new FontFace('Archivo Variable', `url(${fontUrl})`, { weight: '100 900', stretch: '62% 125%' });
        await face.load();
        (self as unknown as { fonts: FontFaceSet }).fonts.add(face);
      } catch {
        /* the overlay falls back to a system font */
      }
    })();
  }
  return fontReady;
}

async function openCache(): Promise<Cache | null> {
  try {
    return await caches.open(IMAGE_CACHE);
  } catch {
    return null;
  }
}

async function handle(encoded: string): Promise<Blob> {
  const key = `${self.location.origin}/__foundframe/img/${encoded}`;
  const cache = await openCache();
  const hit = await cache?.match(key);
  if (hit) return hit.blob();
  const req = decodeRequest(encoded);
  if (req.edits?.overlay) await loadFont();
  const blob = await renderRequest(req, (k) => idbGet<Blob>('blobs', k), offscreenSurface);
  await cache?.put(key, new Response(blob, { headers: { 'Content-Type': 'image/jpeg' } })).catch(() => undefined);
  return blob;
}

self.onmessage = async (e: MessageEvent<{ id: number; encoded: string }>) => {
  const { id, encoded } = e.data;
  try {
    self.postMessage({ id, blob: await handle(encoded) });
  } catch (err) {
    self.postMessage({ id, error: err instanceof Error ? err.message : String(err) });
  }
};
