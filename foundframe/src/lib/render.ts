// Draws one image request: resize (inside, cover with an optional focus box,
// or contain on a background) and the event's branding. Shared by the worker
// (OffscreenCanvas) and the on-page fallback (a regular canvas).

import type { ImageRequest, Overlay } from './imgRequest';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export interface Surface {
  ctx: Ctx;
  toBlob(type: string, quality: number): Promise<Blob>;
}
export type MakeSurface = (w: number, h: number) => Surface;

export const offscreenSurface: MakeSurface = (w, h) => {
  const c = new OffscreenCanvas(w, h);
  return { ctx: c.getContext('2d')!, toBlob: (type, quality) => c.convertToBlob({ type, quality }) };
};

export const pageSurface: MakeSurface = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return {
    ctx: c.getContext('2d')!,
    toBlob: (type, quality) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Canvas export failed'))), type, quality)),
  };
};

export const FONT = '"Archivo Variable", "Archivo", system-ui, sans-serif';
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function setFont(ctx: Ctx, weight: number, size: number, stretch: 'normal' | 'expanded') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  if ('fontStretch' in ctx) (ctx as { fontStretch: string }).fontStretch = stretch;
}

export async function renderRequest(req: ImageRequest, getBlob: (key: string) => Promise<Blob | undefined>, make: MakeSurface): Promise<Blob> {
  const src = await getBlob(req.key);
  if (!src) throw new Error('Photo not found');
  const bmp = await createImageBitmap(src);
  const W0 = bmp.width;
  const H0 = bmp.height;
  const r = req.edits?.resize ?? {};
  const fit = r.fit ?? (r.width && r.height ? 'cover' : 'inside');

  let outW: number, outH: number;
  let sx = 0, sy = 0, sw = W0, sh = H0, dx = 0, dy = 0, dw: number, dh: number;

  if (fit === 'cover' && (r.width || r.height)) {
    outW = Math.round(r.width ?? (W0 * r.height!) / H0);
    outH = Math.round(r.height ?? (H0 * r.width!) / W0);
    const aspect = outW / outH;
    const focus = req.edits?.focus;
    if (focus) {
      // Crop to the focus box, grown to the output's shape and kept inside the photo.
      let [fx, fy, fw, fh] = focus;
      if (fw / fh < aspect) {
        const nw = fh * aspect;
        fx -= (nw - fw) / 2;
        fw = nw;
      } else {
        const nh = fw / aspect;
        fy -= (nh - fh) / 2;
        fh = nh;
      }
      if (fw > W0) [fw, fh] = [W0, W0 / aspect];
      if (fh > H0) [fw, fh] = [H0 * aspect, H0];
      sw = fw;
      sh = fh;
      sx = clamp(fx, 0, W0 - sw);
      sy = clamp(fy, 0, H0 - sh);
    } else {
      const scale = Math.max(outW / W0, outH / H0);
      sw = outW / scale;
      sh = outH / scale;
      sx = (W0 - sw) / 2;
      sy = (H0 - sh) / 2;
    }
    dw = outW;
    dh = outH;
  } else if (fit === 'contain' && r.width && r.height) {
    outW = Math.round(r.width);
    outH = Math.round(r.height);
    const s = Math.min(outW / W0, outH / H0);
    dw = W0 * s;
    dh = H0 * s;
    dx = (outW - dw) / 2;
    dy = (outH - dh) / 2;
  } else {
    const s = Math.min(1, (r.width ?? Infinity) / W0, (r.height ?? Infinity) / H0);
    outW = Math.max(1, Math.round(W0 * s));
    outH = Math.max(1, Math.round(H0 * s));
    dw = outW;
    dh = outH;
  }

  const surface = make(outW, outH);
  const ctx = surface.ctx;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (fit === 'contain') {
    ctx.fillStyle = r.background ?? '#000000';
    ctx.fillRect(0, 0, outW, outH);
  }
  ctx.drawImage(bmp, sx, sy, sw, sh, dx, dy, dw, dh);
  bmp.close();
  const overlay = req.edits?.overlay;
  if (overlay) drawOverlay(ctx, overlay, { x: dx, y: dy, w: dw, h: dh });
  return surface.toBlob('image/jpeg', 0.86);
}

function drawOverlay(ctx: Ctx, o: Overlay, a: { x: number; y: number; w: number; h: number }) {
  const m = Math.min(a.w, a.h);
  ctx.textBaseline = 'middle';
  if (o.style === 'band') {
    const bh = Math.max(14, Math.round(m * 0.085));
    const y = a.y + a.h - bh;
    ctx.fillStyle = o.fill;
    ctx.fillRect(a.x, y, a.w, bh);
    const pad = Math.round(bh * 0.5);
    const fs = Math.max(7, Math.round(bh * 0.42));
    ctx.fillStyle = o.text;
    setFont(ctx, 720, fs, 'expanded');
    ctx.textAlign = 'left';
    ctx.fillText(o.title, a.x + pad, y + bh / 2, a.w * 0.58);
    setFont(ctx, 460, Math.round(fs * 0.92), 'normal');
    ctx.textAlign = 'right';
    ctx.fillText(o.sub, a.x + a.w - pad, y + bh / 2, a.w * 0.34);
  } else {
    const d = Math.max(16, Math.round(m * 0.15));
    const inset = Math.round(m * 0.045);
    const cx = a.x + a.w - inset - d / 2;
    const cy = a.y + a.h - inset - d / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, d / 2, 0, Math.PI * 2);
    ctx.fillStyle = o.fill;
    ctx.fill();
    ctx.lineWidth = Math.max(1, d * 0.035);
    ctx.strokeStyle = o.text;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(cx, cy, d / 2 - d * 0.09, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = o.text;
    setFont(ctx, 760, Math.round(d * (o.mark.length > 2 ? 0.26 : 0.32)), 'expanded');
    ctx.textAlign = 'center';
    ctx.fillText(o.mark, cx, cy + d * 0.02, d * 0.74);
  }
}
