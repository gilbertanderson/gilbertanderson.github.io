// Checks and prepares a photo a photographer adds. Only real JPEG, PNG or WebP
// files get in, and each is re-encoded, which also strips location data and
// other metadata before it's stored.

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 30 * 1024 * 1024;
const LONG_EDGE = 2400;

export class UploadError extends Error {}

function looksLikeImage(b: Uint8Array): boolean {
  const jpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const png = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const webp = String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP';
  return jpeg || png || webp;
}

export async function prepareUpload(file: File): Promise<{ blob: Blob; w: number; h: number }> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (!TYPES.includes(file.type) || !looksLikeImage(head)) throw new UploadError(`${file.name} isn't a JPEG, PNG or WebP photo.`);
  if (file.size > MAX_BYTES) throw new UploadError(`${file.name} is over 30 MB. Export a smaller copy and add that.`);
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new UploadError(`${file.name} couldn't be opened as a photo.`);
  }
  const s = Math.min(1, LONG_EDGE / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * s));
  const h = Math.max(1, Math.round(bmp.height * s));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new UploadError(`${file.name} couldn't be saved.`))), 'image/jpeg', 0.88));
  return { blob, w, h };
}
