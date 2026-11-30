import React from 'react';
import { useImage, type ImageRequest } from '@/lib/img';

interface Props {
  request: ImageRequest;
  alt: string;
  /** Aspect ratio of the drawn image, so the layout doesn't jump while it renders. */
  ratio: number;
  className?: string;
}

/** A photo drawn by the image worker. Shows a quiet placeholder until it's ready. */
export function Photo({ request, alt, ratio, className = '' }: Props) {
  const { src, failed } = useImage(request);
  return (
    <span className={`photo ${src ? 'is-ready' : ''} ${className}`} style={{ aspectRatio: String(ratio) }}>
      {src ? (
        <img src={src} alt={alt} draggable={false} />
      ) : (
        <span className="photo-wait" role="img" aria-label={failed ? `${alt} (couldn't be drawn)` : alt} />
      )}
    </span>
  );
}
