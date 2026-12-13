import { useEffect, useRef, useState } from 'react';
import { hues, motion } from './design/tokens';

/** The story's chapters, in page order. Each id is a section on the page. */
export const CHAPTERS = [
  { id: 'top', label: 'Intro', hue: hues.blue },
  { id: 'work', label: 'Work', hue: hues.violet },
  { id: 'about', label: 'About', hue: hues.teal },
  { id: 'numbers', label: 'Numbers', hue: hues.orange },
  { id: 'story', label: 'Story', hue: hues.blue },
  { id: 'experience', label: 'Experience', hue: hues.orange },
  { id: 'tools', label: 'Skills', hue: hues.magenta },
  { id: 'contact', label: 'Contact', hue: hues.teal },
] as const;

export type ChapterId = (typeof CHAPTERS)[number]['id'];

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Reading progress (0 to 1) and the chapter currently being read. A chapter becomes active once its
 * top passes 40% of the way down the screen. One rAF-throttled scroll listener serves the whole nav.
 */
export function useStory() {
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState(0);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);
      const line = window.innerHeight * 0.4;
      let current = 0;
      CHAPTERS.forEach((c, i) => {
        const el = document.getElementById(c.id);
        if (el && el.getBoundingClientRect().top <= line) current = i;
      });
      // At the very bottom the last chapter may be too short to reach the line; count it as read.
      if (max > 0 && window.scrollY >= max - 2) current = CHAPTERS.length - 1;
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
  return { progress, active };
}

/** Smooth-scrolls to a chapter, or jumps when the visitor has asked for less motion. */
export function goToChapter(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  history.replaceState(null, '', `#${id}`);
  // Keyboard focus follows the page, so the next Tab continues from the chapter that was opened.
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}

/**
 * True once the element has scrolled into view. Without IntersectionObserver (tests, old
 * browsers) or with reduced motion, it is true from the start so nothing stays hidden.
 */
export function useInView<T extends Element>(threshold = 0) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined' || prefersReducedMotion());
  useEffect(() => {
    if (seen || !ref.current) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold, rootMargin: '0px 0px -12% 0px' },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen, threshold]);
  return [ref, seen] as const;
}

/** The easing every story animation shares. */
export const EASE = motion.ease;

/** The step whose box contains `mid`, or the nearest step when the midline is in a gap. */
export function stepAt(boxes: Array<{ top: number; bottom: number } | null>, mid: number): number {
  let nearest = 0;
  let nearestDist = Infinity;
  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i];
    if (!box) continue;
    if (box.top <= mid && box.bottom >= mid) return i;
    const dist = box.bottom < mid ? mid - box.bottom : box.top - mid;
    if (dist < nearestDist) {
      nearestDist = dist;
      nearest = i;
    }
  }
  return nearest;
}

/**
 * Scrollytelling: which of a list of steps is crossing the middle of the screen. Each step registers
 * with `stepRef(i)`. Keyboard focus inside a step also makes it active, so tabbing reads like scrolling.
 * Measured from layout on scroll, so a step that mounts later (after a resize) is still tracked.
 */
export function useActiveStep(count: number) {
  const [active, setActive] = useState(0);
  const els = useRef<(HTMLElement | null)[]>([]);
  const measureRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const boxes = els.current.slice(0, count).map((el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom };
      });
      if (boxes.every((box) => !box)) return;
      const next = stepAt(boxes, window.innerHeight / 2);
      setActive((prev) => (prev === next ? prev : next));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measureRef.current = schedule;
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      measureRef.current = () => {};
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [count]);
  const stepRef = (i: number) => (el: HTMLElement | null) => {
    els.current[i] = el;
    if (el) {
      el.dataset.step = String(i);
      measureRef.current();
    }
  };
  const onFocusStep = (i: number) => () => setActive(i);
  return { active, stepRef, onFocusStep };
}

/**
 * How far an element has travelled through the viewport: 0 as its top enters from the bottom, 1 once
 * its bottom leaves the top (or set `end` to finish sooner). Frame-throttled; returns 1 with reduced
 * motion or without a DOM, so anything driven by it shows its final state.
 */
export function useScrollProgress<T extends HTMLElement>(end = 1) {
  const ref = useRef<T>(null);
  const [progress, setProgress] = useState(() => (typeof window === 'undefined' || prefersReducedMotion() ? 1 : 0));
  useEffect(() => {
    if (prefersReducedMotion() || typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      setProgress(1);
      return;
    }
    let frame = 0;
    const measure = () => {
      frame = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const travelled = (window.innerHeight - r.top) / (window.innerHeight + r.height);
      setProgress(Math.min(1, Math.max(0, travelled / end)));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [end]);
  return [ref, progress] as const;
}
