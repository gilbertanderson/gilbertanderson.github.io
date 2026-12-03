import { useEffect, useRef, useState } from 'react';

/** The story's chapters, in page order. Each id is a section on the page. */
export const CHAPTERS = [
  { id: 'top', label: 'Intro', hue: '#0B63CE' },
  { id: 'work', label: 'Work', hue: '#7C4DDB' },
  { id: 'about', label: 'About', hue: '#0F9D7A' },
  { id: 'numbers', label: 'Numbers', hue: '#D9822B' },
  { id: 'experience', label: 'Story', hue: '#0B63CE' },
  { id: 'tools', label: 'Skills', hue: '#C2407A' },
  { id: 'contact', label: 'Contact', hue: '#0F9D7A' },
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
export const EASE = 'cubic-bezier(.2,.8,.2,1)';
