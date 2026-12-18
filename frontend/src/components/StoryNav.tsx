import { useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';
import { chapterClick } from '../chapterClick';
import { colors, size } from '../design/tokens';
import { CHAPTERS, EASE, prefersReducedMotion } from '../motion';
import { mono, dur, shape } from '../theme';

type Props = { progress: number; active: number };

const reduce = { '@media (prefers-reduced-motion: reduce)': { transition: 'none' } };

/** True for a few seconds the first time the reader moves past the intro, so the rail shows what it is. */
export function useRailPeek(active: number, ms = 3500) {
  const [peek, setPeek] = useState(false);
  const shown = useRef(false);
  useEffect(() => {
    if (active < 1 || shown.current) return;
    shown.current = true;
    if (prefersReducedMotion()) return;
    setPeek(true);
    const timer = setTimeout(() => setPeek(false), ms);
    return () => clearTimeout(timer);
  }, [active, ms]);
  return peek;
}

/**
 * Wide screens: a rail of chapter markers on the right edge. The marker for the chapter being read
 * stretches into a bar and its name slides out; read chapters fill with the accent color.
 */
export function ChapterRail({ active }: Pick<Props, 'active'>) {
  // Interviewers did not notice the rail at first (Dec 17 2026): every label slides out for a few
  // seconds the first time the reader leaves the intro, and a small "Jump to" caption always sits above it.
  const peek = useRailPeek(active);
  return (
    <Box
      component="nav"
      aria-label="Chapters"
      sx={{ position: 'fixed', right: 20, top: '50%', transform: 'translateY(-50%)', zIndex: 1000, display: { xs: 'none', lg: 'flex' }, flexDirection: 'column', alignItems: 'flex-end', gap: 1 }}
    >
      <Typography
        aria-hidden="true"
        data-testid="rail-caption"
        sx={{ fontFamily: mono, fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'text.secondary', pr: 0.5, mb: 0.5 }}
      >
        Jump to
      </Typography>
      {CHAPTERS.map((c, i) => {
        const on = i === active;
        return (
          <ButtonBase
            key={c.id}
            component="a"
            href={`#${c.id}`}
            aria-label={`${c.label} chapter`}
            aria-current={on ? 'location' : undefined}
            onClick={chapterClick(c.id)}
            sx={{
              position: 'relative',
              justifyContent: 'flex-end',
              minWidth: size.touch,
              minHeight: size.touch,
              borderRadius: shape.sm,
              '& .label': { opacity: on || peek ? 1 : 0, transform: on || peek ? 'translateY(-50%)' : 'translate(8px, -50%)' },
              '&:hover .label, &.Mui-focusVisible .label': { opacity: 1, transform: 'translateY(-50%)' },
            }}
          >
            <Typography
              component="span"
              className="label"
              sx={{ position: 'absolute', right: '100%', top: '50%', mr: 0.5, whiteSpace: 'nowrap', pointerEvents: 'none', fontFamily: mono, fontSize: 12, letterSpacing: '0.06em', textTransform: 'uppercase', color: on ? 'text.primary' : 'text.secondary', bgcolor: 'background.default', px: 0.75, borderRadius: shape.sm, transition: `opacity ${dur.base} ${EASE}, transform ${dur.base} ${EASE}`, ...reduce }}
            >
              {c.label}
            </Typography>
            <Box
              component="span"
              sx={{
                display: 'block',
                width: on ? 8 : 6,
                height: on ? 28 : 6,
                borderRadius: shape.sm,
                bgcolor: i <= active ? 'primary.main' : 'text.disabled',
                transition: `height ${dur.slow} ${EASE}, width ${dur.slow} ${EASE}, background-color ${dur.base}`,
                ...reduce,
              }}
            />
          </ButtonBase>
        );
      })}
    </Box>
  );
}

/**
 * Phones and tablets: a floating scrubber along the bottom, like a video timeline. Each chapter is
 * a tick, the filled track is how far the story has been read, and the label names the chapter.
 * It slides up once the reader leaves the intro.
 */
/** True while the reader is scrolling down, so a floating bar can step out of the way of the text. */
export function useScrollingDown() {
  const [down, setDown] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 6) return;
      setDown(y > last);
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return down;
}

export function StoryScrubber({ progress, active }: Props) {
  const down = useScrollingDown();
  // Out of the way while reading down the page; back as soon as the reader scrolls up, or at the end.
  const visible = (active > 0 || progress > 0.04) && (!down || progress > 0.97);
  const last = CHAPTERS.length - 1;
  return (
    <Box
      component="nav"
      aria-label="Story progress"
      sx={(theme) => ({
        position: 'fixed',
        left: 12,
        right: 12,
        bottom: 'calc(12px + env(safe-area-inset-bottom))',
        zIndex: 1000,
        display: { xs: 'block', lg: 'none' },
        px: 2.5,
        pt: 1,
        pb: 1.25,
        borderRadius: shape.lg,
        border: 1,
        borderColor: 'divider',
        bgcolor: alpha(colors.light.surface, 0.86),
        backdropFilter: 'saturate(1.4) blur(14px)',
        WebkitBackdropFilter: 'saturate(1.4) blur(14px)',
        transform: visible ? 'none' : 'translateY(140%)',
        visibility: visible ? 'visible' : 'hidden',
        transition: `transform ${dur.slow} ${EASE}, visibility ${dur.slow}`,
        ...reduce,
        ...theme.applyStyles('dark', { bgcolor: alpha(colors.dark.surface, 0.86) }),
      })}
    >
      <Typography aria-hidden="true" sx={{ fontFamily: mono, fontSize: 11, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary', textAlign: 'center', mb: 0.5 }}>
        {String(active).padStart(2, '0')} / {String(last).padStart(2, '0')} · <Box component="span" sx={{ color: 'text.primary' }}>{CHAPTERS[active].label}</Box>
      </Typography>
      <Box sx={{ position: 'relative', height: 24 }}>
        <Box sx={{ position: 'absolute', left: 0, right: 0, top: 10, height: 4, borderRadius: shape.sm, bgcolor: 'action.selected' }} />
        <Box sx={{ position: 'absolute', left: 0, right: 0, top: 10, height: 4, borderRadius: shape.sm, bgcolor: 'primary.main', transformOrigin: 'left', transform: `scaleX(${progress})` }} />
        {CHAPTERS.map((c, i) => {
          const on = i === active;
          return (
            <ButtonBase
              key={c.id}
              component="a"
              href={`#${c.id}`}
              aria-label={`${c.label} chapter`}
              aria-current={on ? 'location' : undefined}
              onClick={chapterClick(c.id)}
              sx={{ position: 'absolute', top: -10, left: `${(i / last) * 100}%`, transform: 'translateX(-50%)', width: 44, height: 44, borderRadius: shape.round }}
            >
              <Box
                component="span"
                sx={{
                  width: on ? 14 : 8,
                  height: on ? 14 : 8,
                  borderRadius: shape.round,
                  bgcolor: i <= active ? 'primary.main' : 'background.paper',
                  border: 2,
                  borderColor: i <= active ? 'primary.main' : 'text.disabled',
                  transition: `width ${dur.base} ${EASE}, height ${dur.base} ${EASE}, background-color ${dur.base}`,
                  ...reduce,
                }}
              />
            </ButtonBase>
          );
        })}
      </Box>
    </Box>
  );
}
