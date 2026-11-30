import React, { useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';
import { Photo } from './Photo';
import { imageUrl, type ImageRequest } from '@/lib/img';
import type { Photo as PhotoRec } from '@/lib/types';

interface Props {
  photos: PhotoRec[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  /** Accessible name for the photo, e.g. "Photo 3 of 11". */
  label: (p: PhotoRec, i: number) => string;
  request: (p: PhotoRec) => ImageRequest;
  /** Drawn over the photo in its own coordinates, as percentages of width and height. */
  layer?: (p: PhotoRec) => React.ReactNode;
  caption?: (p: PhotoRec) => React.ReactNode;
  actions?: (p: PhotoRec) => React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

/** A full-screen photo viewer: arrow keys and swipes move through the set, Escape closes. */
export function Lightbox({ photos, index, onIndex, onClose, label, request, layer, caption, actions, className = '', style }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const swipe = useRef<number | null>(null);
  const p = photos[index];
  const go = useCallback((d: number) => onIndex((index + d + photos.length) % photos.length), [index, onIndex, photos.length]);

  // Modal behavior: everything behind is inert, focus returns where it was.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const root = document.getElementById('root');
    root?.setAttribute('inert', '');
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      root?.removeAttribute('inert');
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, []);

  // Draw the neighbors ahead of time so moving through the set feels instant.
  useEffect(() => {
    for (const d of [1, -1]) {
      const n = photos[(index + d + photos.length) % photos.length];
      if (n) void imageUrl(request(n)).catch(() => undefined);
    }
  }, [index, photos, request]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowRight' && photos.length > 1) {
      e.preventDefault();
      go(1);
    } else if (e.key === 'ArrowLeft' && photos.length > 1) {
      e.preventDefault();
      go(-1);
    } else if (e.key === 'Tab') {
      const items = ref.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])');
      if (!items?.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  if (!p) return null;
  const name = label(p, index);
  return createPortal(
    <div
      ref={ref}
      className={`lightbox ${className}`}
      style={style}
      role="dialog"
      aria-modal="true"
      aria-label={name}
      onKeyDown={onKeyDown}
    >
      <div className="lightbox-bar">
        <p className="lightbox-count" aria-live="polite">{name}</p>
        <button ref={closeRef} type="button" className="icon-btn" onClick={onClose} aria-label="Close">
          {Icon.close}
        </button>
      </div>
      <div
        className="lightbox-stage"
        onPointerDown={(e) => (swipe.current = e.clientX)}
        onPointerUp={(e) => {
          if (swipe.current == null || photos.length < 2) return;
          const dx = e.clientX - swipe.current;
          swipe.current = null;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        }}
      >
        {photos.length > 1 && (
          <button type="button" className="icon-btn lightbox-nav is-prev" onClick={() => go(-1)} aria-label="Previous photo">
            {Icon.prev}
          </button>
        )}
        <figure className="lightbox-figure" style={{ aspectRatio: `${p.w} / ${p.h}`, ['--ratio' as string]: p.w / p.h }}>
          <Photo key={p.id} request={request(p)} alt={name} ratio={p.w / p.h} />
          {layer && <div className="lightbox-layer">{layer(p)}</div>}
        </figure>
        {photos.length > 1 && (
          <button type="button" className="icon-btn lightbox-nav is-next" onClick={() => go(1)} aria-label="Next photo">
            {Icon.next}
          </button>
        )}
      </div>
      <div className="lightbox-foot">
        {caption && <div className="lightbox-caption">{caption(p)}</div>}
        {actions && <div className="lightbox-actions">{actions(p)}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** Position helper for lightbox layers: a box in photo pixels as CSS percentages. */
export function boxStyle(p: PhotoRec, [x, y, w, h]: [number, number, number, number], grow = 0): React.CSSProperties {
  const gx = w * grow;
  const gy = h * grow;
  return {
    left: `${((x - gx) / p.w) * 100}%`,
    top: `${((y - gy) / p.h) * 100}%`,
    width: `${((w + gx * 2) / p.w) * 100}%`,
    height: `${((h + gy * 2) / p.h) * 100}%`,
  };
}
