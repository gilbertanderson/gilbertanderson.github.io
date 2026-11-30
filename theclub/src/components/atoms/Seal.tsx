import React, { useId, useMemo } from 'react';
import { mix } from '@/theme/color';

// A wax seal pressed with the club's monogram. The edge is irregular the way
// poured wax is, and the irregularity is seeded from the club's name, so each
// club's seal always has the same shape.

function seeded(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function waxPath(seed: string): string {
  const rand = seeded(seed);
  const n = 22;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const r = 44 + (rand() - 0.5) * 5.5;
    return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r];
  });
  // Smooth closed curve through the midpoints.
  const mid = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let d = '';
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const next = pts[(i + 1) % n];
    const m = mid(p, next);
    if (i === 0) {
      const start = mid(pts[n - 1], p);
      d += `M${start[0].toFixed(2)} ${start[1].toFixed(2)}`;
    }
    d += ` Q${p[0].toFixed(2)} ${p[1].toFixed(2)} ${m[0].toFixed(2)} ${m[1].toFixed(2)}`;
  }
  return d + 'Z';
}

export function Seal({
  color,
  monogram,
  size = 48,
  label,
  className,
}: {
  color: string;
  monogram: string;
  size?: number;
  /** Accessible name; leave out when the club name is already next to it. */
  label?: string;
  className?: string;
}) {
  const id = useId().replace(/:/g, '');
  const path = useMemo(() => waxPath(monogram + color), [monogram, color]);
  const light = mix(color, '#FFFFFF', 0.32);
  const dark = mix(color, '#000000', 0.42);
  const ink = mix(color, '#000000', 0.62);
  const deep = mix(color, '#000000', 0.25);
  const text = monogram.slice(0, 2);
  const fontSize = text.length > 1 ? 27 : 36;

  return (
    <svg
      className={`seal${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <defs>
        <radialGradient id={`w${id}`} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor={light} />
          <stop offset="0.45" stopColor={color} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
        <radialGradient id={`p${id}`} cx="58%" cy="62%" r="60%">
          <stop offset="0" stopColor={color} />
          <stop offset="1" stopColor={deep} />
        </radialGradient>
      </defs>
      <path d={path} fill={`url(#w${id})`} />
      <circle cx="50" cy="50" r="31" fill={`url(#p${id})`} />
      <circle cx="50" cy="50" r="31" fill="none" stroke={dark} strokeWidth="1.6" />
      <circle cx="50" cy="50" r="27.5" fill="none" stroke={light} strokeOpacity="0.45" strokeWidth="0.8" />
      {/* Embossed monogram: a light edge under a dark impression. */}
      <text x="51.2" y="51.8" textAnchor="middle" dominantBaseline="central" fontSize={fontSize} fill={light} fillOpacity="0.85">{text}</text>
      <text x="50" y="50.5" textAnchor="middle" dominantBaseline="central" fontSize={fontSize} fill={ink}>{text}</text>
      <ellipse cx="36" cy="27" rx="10" ry="4.5" fill="#FFFFFF" fillOpacity="0.16" transform="rotate(-28 36 27)" />
    </svg>
  );
}
