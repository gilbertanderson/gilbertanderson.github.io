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

/**
 * The tour guide: a bar along the bottom that says which part of the site is being built and takes
 * the reader to the next one. It never scrolls by itself. Like the story scrubber, it steps aside
 * while the reader scrolls down and returns on scroll-up or at the end of the page.
 */
export default function TourGuide({ active }: { active: number }) {
  const inIntro = useInIntro();
  const down = useScrollingDown();
  const last = CHAPTERS.length - 1;
  const next = inIntro ? CHAPTERS[0] : CHAPTERS[active === last ? 0 : active + 1];
  const label = inIntro ? 'Start the tour' : active === last ? 'Back to top' : `Next: ${next.label}`;
  // Stay put through the intro (Start the tour) and at the end; otherwise mirror StoryScrubber.
  const visible = inIntro || !down || active === last;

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
          {inIntro ? 'Guided build' : <><Box component="span" sx={{ '@media (max-width:399.95px)': { display: 'none' } }}>Building </Box>{active + 1}/{CHAPTERS.length} · <Box component="span" sx={{ color: 'text.primary' }}>{CHAPTERS[active].label}</Box></>}
        </Typography>
        {/* One block per chapter, filled as the tour gets there. */}
        <Box aria-hidden="true" sx={{ display: 'flex', gap: '3px', mt: 0.75 }}>
          {CHAPTERS.map((c, i) => (
            <Box key={c.id} sx={{ flex: 1, height: 6, bgcolor: !inIntro && i <= active ? c.hue : 'action.selected' }} />
          ))}
        </Box>
      </Box>
      {!inIntro && active > 0 ? (
        <Button size="small" color="inherit" onClick={() => goToChapter(CHAPTERS[active - 1].id)} sx={{ minWidth: 0 }}>
          Back
        </Button>
      ) : null}
      <Button size="small" variant="contained" onClick={() => goToChapter(next.id)} sx={{ whiteSpace: 'nowrap' }}>
        {label}
      </Button>
    </Box>
  );
}
