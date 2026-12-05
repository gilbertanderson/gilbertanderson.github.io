/**
 * Scroll state for the /v3/ 3D scene, kept outside React so the canvas can read it every frame
 * without re-rendering anything. Pure helpers are exported for tests.
 */
import { CHAPTERS } from '../motion';

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const smoothstep = (a: number, b: number, t: number) => {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};

/** How far through the tunnel intro the reader is: 0 at the top, 1 once the intro has scrolled past. */
export function tunnelProgress(scrollY: number, introHeight: number, vh: number): number {
  const travel = Math.max(1, introHeight - vh);
  return clamp01(scrollY / travel);
}

export type Range = { start: number; end: number };

/** A chapter starts when its top passes 40% down the screen, like the rest of the site. */
export function chapterRanges(tops: number[], max: number, vh: number): Range[] {
  const starts = tops.map((t) => t - vh * 0.4);
  return starts.map((s, i) => {
    const next = starts.slice(i + 1).find(Number.isFinite) ?? max;
    const start = Math.min(s, max - vh * 0.5);
    return { start, end: Math.max(start + 1, Math.min(next, max)) };
  });
}

/** The active chapter (-1 before the first) and how far through it the reader is. */
export function chapterAt(y: number, ranges: Range[]): { index: number; local: number } {
  let index = -1;
  ranges.forEach((r, i) => {
    if (Number.isFinite(r.start) && y >= r.start) index = i;
  });
  if (index < 0) return { index, local: 0 };
  const r = ranges[index];
  return { index, local: clamp01((y - r.start) / (r.end - r.start)) };
}

/** Live values, refreshed on scroll and resize. */
export const scrollState = {
  y: 0,
  vh: 800,
  vw: 1200,
  tunnel: 0,
  chapter: -1,
  local: 0,
};

const ids = CHAPTERS.map((c) => c.id);

export function measureScroll() {
  const vh = window.innerHeight;
  const y = window.scrollY;
  const max = Math.max(1, document.documentElement.scrollHeight - vh);
  const intro = document.getElementById('intro');
  const tops = ids.map((id) => {
    const el = document.getElementById(id);
    return el ? el.getBoundingClientRect().top + y : Infinity;
  });
  const { index, local } = chapterAt(y, chapterRanges(tops, max, vh));
  scrollState.y = y;
  scrollState.vh = vh;
  scrollState.vw = window.innerWidth;
  scrollState.tunnel = intro ? tunnelProgress(y, intro.offsetHeight, vh) : 1;
  scrollState.chapter = index;
  scrollState.local = local;
}
