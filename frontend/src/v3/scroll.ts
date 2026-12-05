/**
 * Scroll state for the /v3/ 3D scene, kept outside React so the canvas can read it every frame
 * without re-rendering anything. Pure helpers are exported for tests.
 */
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

/** Live values, refreshed on scroll and resize. */
export const scrollState = {
  tunnel: 0,
};

export function measureScroll() {
  const intro = document.getElementById('intro');
  scrollState.tunnel = intro ? tunnelProgress(window.scrollY, intro.offsetHeight, window.innerHeight) : 1;
}
