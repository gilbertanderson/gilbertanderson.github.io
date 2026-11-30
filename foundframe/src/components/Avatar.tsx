import React from 'react';
import { Photo } from './Photo';
import { req } from '@/lib/img';
import { initials } from '@/lib/select';
import type { Box, Photo as PhotoRec } from '@/lib/types';

/** A guest's face, cropped from their best photo the way a smart crop would. */
export function Avatar({ name, portrait, size = 44 }: { name: string; portrait?: { photo: PhotoRec; face: Box }; size?: number }) {
  if (!portrait) return <span className="avatar avatar-initials" aria-hidden="true" style={{ width: size, height: size }}>{initials(name)}</span>;
  const [x, y, w, h] = portrait.face;
  const pad = w * 0.55;
  const focus: Box = [x - pad, y - pad * 0.7, w + pad * 2, h + pad * 1.6];
  return (
    <span className="avatar" style={{ width: size, height: size }} aria-hidden="true">
      <Photo request={req(portrait.photo.key, { resize: { width: size * 2, height: size * 2, fit: 'cover' }, focus })} alt="" ratio={1} />
    </span>
  );
}
