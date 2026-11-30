import React, { useState } from 'react';
import { fillWithText } from '@/theme/color';

// Initials sit on one of a few jewel tones, picked from the name so a person
// keeps the same color everywhere.
const TONES = ['#7A1F2E', '#2D4E9B', '#1F6B4F', '#6A3E9B', '#8A5A1E', '#0E6B82', '#5A5047'];

function toneFor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return fillWithText(TONES[Math.abs(h) % TONES.length]);
}

export function initials(name?: string) {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function Avatar({ src, name, size = 40 }: { src?: string | null; name?: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const tone = toneFor(name || '?');
  if (src && !failed) {
    return (
      <span className="avatar" style={{ width: size, height: size }}>
        <img src={src} alt="" onError={() => setFailed(true)} />
      </span>
    );
  }
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38, background: tone.fill, color: tone.text }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}
