import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';
import { colors } from '../design/tokens';
import { CHAPTERS, EASE, goToChapter } from '../motion';
import { mono, dur, shape } from '../theme';
import { useScrollingDown } from './StoryNav';

const reduce = { '@media (prefers-reduced-motion: reduce)': { transition: 'none' } };

/** True while the 3D intro still fills the screen, before the profile reaches the reading line. */
function useInIntro() {
  const [inIntro, setInIntro] = useState(true);
  useEffect(() => {
    const measure = () => {
      const top = document.getElementById('top');
      setInIntro(!!top && top.getBoundingClientRect().top > window.innerHeight * 0.4);
    };
    measure();
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, []);
  return inIntro;
}

export type TourStop = { id: string; label: string; hue: string };

/**
 * The tour's stops: every chapter, plus Featured work, which sits inside the Work chapter but is a
 * stop of its own so the tour doesn't jump straight past it. A stop is only kept when its section is
 * on the page.
 */
export function tourStops(): TourStop[] {
  const stops: TourStop[] = [];
  for (const c of CHAPTERS) {
    stops.push(c);
    if (c.id === 'work') stops.push({ id: 'featured', label: 'Featured', hue: c.hue });
  }
  if (typeof document === 'undefined') return stops;
  const present = stops.filter((s) => document.getElementById(s.id));
  return present.length ? present : stops;
}

/** The tour stop being read, by the same rule as the chapters: its top has passed 40% of the screen. */
function useTourStop() {
  const [stops, setStops] = useState<TourStop[]>(() => tourStops());
  const [active, setActive] = useState(0);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const list = tourStops();
      setStops((prev) => (prev.map((s) => s.id).join() === list.map((s) => s.id).join() ? prev : list));
      const line = window.innerHeight * 0.4;
      let current = 0;
      list.forEach((s, i) => {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= line) current = i;
      });
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max > 0 && window.scrollY >= max - 2) current = list.length - 1;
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
  return { stops, active };
}

/**
 * True while the page is being moved by the tour's own buttons. The smooth scroll they start reads
 * as "scrolling down", which used to hide the bar the moment Start the tour was pressed, and on a
 * phone the reader had to scroll back up to get it back. It ends as soon as the reader scrolls by
 * hand (touch, wheel or keys).
 */
function useTourDriving() {
  const [driving, setDriving] = useState(false);
  useEffect(() => {
    if (!driving) return;
    const stop = () => setDriving(false);
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) stop();
    };
    window.addEventListener('touchmove', stop, { passive: true });
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('touchmove', stop);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('keydown', onKey);
    };
  }, [driving]);
  return [driving, () => setDriving(true)] as const;
}

/** True for a moment after each scroll; the bar comes back once the reader stops scrolling. */
function useScrolling(settle = 900) {
  const [scrolling, setScrolling] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      setScrolling(true);
      clearTimeout(timer);
      timer = setTimeout(() => setScrolling(false), settle);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      clearTimeout(timer);
    };
  }, [settle]);
  return scrolling;
}

/**
 * The tour guide: a bar along the bottom that says which part of the site is being built and takes
 * the reader to the next one. It never scrolls by itself. It steps aside while the reader scrolls
 * down by hand, and comes back on scroll-up, when they stop scrolling, and at the end of the page.
 * It stays put while its own buttons move the page.
 */
export default function TourGuide() {
  const inIntro = useInIntro();
  const down = useScrollingDown();
  const scrolling = useScrolling();
  const [driving, drive] = useTourDriving();
  const { stops, active } = useTourStop();
  const last = stops.length - 1;
  // From the 3D intro, Start the tour goes straight to the projects (the Work chapter) instead of the
  // profile, which sits several screens of tunnel below (interviewer feedback, Dec 17 2026).
  const next = inIntro ? stops.find((s) => s.id === 'work') ?? stops[0] : stops[active === last ? 0 : active + 1];
  const label = inIntro ? 'Start the tour' : active === last ? 'Back to top' : `Next: ${next.label}`;
  const visible = inIntro || driving || !down || !scrolling || active === last;
  const go = (id: string) => {
    drive();
    goToChapter(id);
  };

  return (
    <Box
      component="nav"
      aria-label="Site tour"
      sx={(theme) => ({
        position: 'fixed',
        left: '50%',
        transform: visible ? 'translateX(-50%)' : 'translate(-50%, 140%)',
        visibility: visible ? 'visible' : 'hidden',
        bottom: 'calc(12px + env(safe-area-inset-bottom))',
        zIndex: 1001,
        width: 'min(440px, calc(100vw - 24px))',
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        p: 1,
        pl: 2,
        border: 1,
        borderColor: 'divider',
        borderRadius: shape.lg,
        bgcolor: alpha(colors.light.surface, 0.9),
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        transition: `transform ${dur.slow} ${EASE}, visibility ${dur.slow}`,
        ...reduce,
        '@media print': { display: 'none' },
        ...theme.applyStyles('dark', { bgcolor: alpha(colors.dark.surface, 0.9) }),
      })}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography aria-live="polite" sx={{ fontFamily: mono, fontSize: 11, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {/* The word "Building" goes on the narrowest screens, so the chapter name never runs into Back. */}
          {inIntro ? 'Guided build' : <><Box component="span" sx={{ '@media (max-width:399.95px)': { display: 'none' } }}>Building </Box>{active + 1}/{stops.length} · <Box component="span" sx={{ color: 'text.primary' }}>{stops[active].label}</Box></>}
        </Typography>
        {/* One block per chapter, filled as the tour gets there. */}
        <Box aria-hidden="true" sx={{ display: 'flex', gap: '3px', mt: 0.75 }}>
          {stops.map((c, i) => (
            <Box key={c.id} sx={{ flex: 1, height: 6, bgcolor: !inIntro && i <= active ? c.hue : 'action.selected' }} />
          ))}
        </Box>
      </Box>
      {!inIntro && active > 0 ? (
        <Button size="small" color="inherit" onClick={() => go(stops[active - 1].id)} sx={{ minWidth: 0 }}>
          Back
        </Button>
      ) : null}
      <Button size="small" variant="contained" onClick={() => go(next.id)} sx={{ whiteSpace: 'nowrap' }}>
        {label}
      </Button>
    </Box>
  );
}
