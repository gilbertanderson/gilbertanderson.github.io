// Small color toolkit for the theme engine. Every theme, custom accent and
// club color passes through these so text always meets WCAG contrast, no
// matter what someone picks.

type RGB = [number, number, number];

export function parseHex(hex: string): RGB {
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return [0, 0, 0];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
}

export function toHex([r, g, b]: RGB): string {
  return '#' + [r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
}

export const isHex = (s: string) => /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s.trim());

export function luminance(hex: string): number {
  const c = parseHex(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/** Blend a toward b by t (0..1). */
export function mix(a: string, b: string, t: number): string {
  const A = parseHex(a);
  const B = parseHex(b);
  return toHex([0, 1, 2].map((i) => A[i] + (B[i] - A[i]) * t) as RGB);
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Nudge `color` darker or lighter (whichever moves it away from `bg`) until it
 * reaches `min` contrast against every background given. Keeps the hue, so a
 * club's red stays recognizably its red.
 */
export function ensureContrast(color: string, bgs: string | string[], min = 4.5): string {
  const list = Array.isArray(bgs) ? bgs : [bgs];
  const worst = (c: string) => Math.min(...list.map((b) => contrast(c, b)));
  if (worst(color) >= min) return toHex(parseHex(color));
  const darkBg = list.reduce((s, b) => s + luminance(b), 0) / list.length < 0.35;
  const target = darkBg ? '#FFFFFF' : '#000000';
  for (let t = 0.04; t <= 1.0001; t += 0.04) {
    const c = mix(color, target, t);
    if (worst(c) >= min) return c;
  }
  return target;
}

/** Text color for a filled surface: whichever of white or ink reads better. */
export function onColor(fill: string, ink = '#111111'): string {
  return contrast(fill, '#FFFFFF') >= contrast(fill, ink) ? '#FFFFFF' : ink;
}

/**
 * A fill color that carries text: the color itself if white or ink text reaches
 * 4.5:1 on it, otherwise the nearest shade that does.
 */
export function fillWithText(color: string, ink = '#111111'): { fill: string; text: string } {
  let fill = toHex(parseHex(color));
  for (let i = 0; i < 25; i++) {
    const text = onColor(fill, ink);
    if (contrast(fill, text) >= 4.5) return { fill, text };
    fill = mix(fill, text === '#FFFFFF' ? '#000000' : '#FFFFFF', 0.05);
  }
  return { fill, text: onColor(fill, ink) };
}
