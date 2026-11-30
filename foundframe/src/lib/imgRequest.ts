// Image requests, in the same shape the AWS Serverless Image Handler takes:
// base64-encoded JSON naming a bucket, a key and Sharp-style edits. A hosted
// FoundFrame would put these after a CloudFront domain. No React here: the
// image worker imports this file too.

import type { Box } from './types';

export const BUCKET = 'foundframe-demo';
export const IMAGE_CACHE = 'foundframe-img-v1';

export interface Overlay {
  style: 'band' | 'mark';
  fill: string;
  text: string;
  title: string;
  sub: string;
  mark: string;
}

export interface Edits {
  resize?: { width?: number; height?: number; fit?: 'cover' | 'contain' | 'inside'; background?: string };
  /** With fit "cover", crop to this box (e.g. a face plus padding), like the handler's smartCrop. */
  focus?: Box;
  overlay?: Overlay;
}

export interface ImageRequest {
  bucket: string;
  key: string;
  edits?: Edits;
}

export function encodeRequest(req: ImageRequest): string {
  const bytes = new TextEncoder().encode(JSON.stringify(req));
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeRequest(encoded: string): ImageRequest {
  const b64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const req = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))) as ImageRequest;
  if (typeof req?.key !== 'string' || req.bucket !== BUCKET) throw new Error('Not a FoundFrame image request');
  return req;
}

/** The path a request would have on a CDN. Also the cache key. */
export const req = (key: string, edits?: Edits): ImageRequest => ({ bucket: BUCKET, key, edits });

export const requestPath = (req: ImageRequest) => `img/${encodeRequest(req)}`;

