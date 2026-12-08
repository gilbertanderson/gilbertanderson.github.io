import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';
import { chapterClick } from '../chapterClick';
import { colors } from '../design/tokens';
import { CHAPTERS, EASE } from '../motion';
import { mono } from '../theme';

type Props = { progress: number; active: number };

const reduce = { '@media (prefers-reduced-motion: reduce)': { transition: 'none' } };

/**
 * Wide screens: a rail of chapter markers on the right edge. The marker for the chapter being read
 * stretches into a bar and its name slides out; read chapters fill with the accent color.
 */
export function ChapterRail({ active }: Pick<Props, 'active'>) {
  return (
    <Box
      component="nav"
      aria-label="Chapters"
      sx={{ position: 'fixed', right: 20, top: '50%', transform: 'translateY(-50%)', zIndex: 1000, display: { xs: 'none', lg: 'flex' }, flexDirection: 'column', alignItems: 'flex-end', gap: 1 }}
    >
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
              minWidth: 24,
              minHeight: 24,
              py: 0.75,
              borderRadius: 1,
              '& .label': { opacity: on ? 1 : 0, transform: on ? 'translateY(-50%)' : 'translate(8px, -50%)' },
              '&:hover .label, &.Mui-focusVisible .label': { opacity: 1, transform: 'translateY(-50%)' },
              '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
            }}
          >
            <Typography
              component="span"
              className="label"
              sx={{ position: 'absolute', right: '100%', top: '50%', mr: 0.5, whiteSpace: 'nowrap', pointerEvents: 'none', fontFamily: mono, fontSize: 12, letterSpacing: '0.06em', textTransform: 'uppercase', color: on ? 'text.primary' : 'text.secondary', bgcolor: 'background.default', px: 0.75, borderRadius: 0.5, transition: `opacity 300ms ${EASE}, transform 400ms ${EASE}`, ...reduce }}
            >
              {c.label}
            </Typography>
            <Box
              component="span"
              sx={{
                display: 'block',
                width: on ? 8 : 6,
                height: on ? 28 : 6,
                borderRadius: 4,
                bgcolor: i <= active ? 'primary.main' : 'text.disabled',
                transition: `height 450ms ${EASE}, width 450ms ${EASE}, background-color 300ms`,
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
function useScrollingDown() {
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
        borderRadius: 99,
        border: 1,
        borderColor: 'divider',
        bgcolor: alpha(colors.light.surface, 0.86),
        backdropFilter: 'saturate(1.4) blur(14px)',
        WebkitBackdropFilter: 'saturate(1.4) blur(14px)',
        boxShadow: '0 8px 28px rgba(0,0,0,0.12)',
        transform: visible ? 'none' : 'translateY(140%)',
        visibility: visible ? 'visible' : 'hidden',
        transition: `transform 500ms ${EASE}, visibility 500ms`,
        ...reduce,
        ...theme.applyStyles('dark', { bgcolor: alpha(colors.dark.surface, 0.86), boxShadow: '0 8px 28px rgba(0,0,0,0.5)' }),
      })}
    >
      <Typography aria-hidden="true" sx={{ fontFamily: mono, fontSize: 11, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary', textAlign: 'center', mb: 0.5 }}>
        {String(active).padStart(2, '0')} / {String(last).padStart(2, '0')} · <Box component="span" sx={{ color: 'text.primary' }}>{CHAPTERS[active].label}</Box>
      </Typography>
      <Box sx={{ position: 'relative', height: 24 }}>
        <Box sx={{ position: 'absolute', left: 0, right: 0, top: 10, height: 4, borderRadius: 2, bgcolor: 'action.selected' }} />
        <Box sx={{ position: 'absolute', left: 0, right: 0, top: 10, height: 4, borderRadius: 2, bgcolor: 'primary.main', transformOrigin: 'left', transform: `scaleX(${progress})` }} />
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
              sx={{ position: 'absolute', top: -10, left: `${(i / last) * 100}%`, transform: 'translateX(-50%)', width: 44, height: 44, borderRadius: '50%' }}
            >
              <Box
                component="span"
                sx={{
                  width: on ? 14 : 8,
                  height: on ? 14 : 8,
                  borderRadius: '50%',
                  bgcolor: i <= active ? 'primary.main' : 'background.paper',
                  border: 2,
                  borderColor: i <= active ? 'primary.main' : 'text.disabled',
                  transition: `width 400ms ${EASE}, height 400ms ${EASE}, background-color 300ms`,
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
