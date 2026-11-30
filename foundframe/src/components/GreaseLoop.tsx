import React, { useMemo } from 'react';

// The loop a photographer draws around a keeper on a contact sheet with a
// grease pencil. Each frame number draws a slightly different loop, and the
// stroke runs past its start the way a hand-drawn one does.
function loopPath(seed: number): string {
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const start = -2.2 + rnd() * 0.6;
  const turns = 1.12 + rnd() * 0.08;
  const steps = 26;
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = start + (i / steps) * Math.PI * 2 * turns;
    const wob = 1 + (rnd() - 0.5) * 0.05;
    const drift = (i / steps) * 0.05;
    pts.push([50 + Math.cos(t) * (49 - drift * 40) * wob, 50 + Math.sin(t) * (48 + drift * 30) * wob]);
  }
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[i + 1];
    d += ` Q${x.toFixed(1)} ${y.toFixed(1)} ${((x + nx) / 2).toFixed(1)} ${((y + ny) / 2).toFixed(1)}`;
  }
  return d;
}

export function GreaseLoop({ seed, drawn = false }: { seed: number; drawn?: boolean }) {
  const d = useMemo(() => loopPath(seed), [seed]);
  return (
    <svg className={`grease-loop ${drawn ? 'is-drawing' : ''}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d={d} pathLength={1} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
