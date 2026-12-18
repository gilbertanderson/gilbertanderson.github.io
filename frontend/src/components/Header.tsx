import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';
import { chapterClick } from '../chapterClick';
import { colors, size } from '../design/tokens';
import { CHAPTERS, EASE } from '../motion';
import ChapterMenu from './ChapterMenu';
import FeedbackButton from './FeedbackButton';
import ResumeMenu from './ResumeMenu';
import ThemeToggle from './ThemeToggle';
import Wrap from './Wrap';
import { dur, shape } from '../theme';

type Props = {
  name: string;
  avatar?: string | null;
  progress: number;
  active: number;
  resume?: string | null;
  resumePdf?: string | null;
};

/** Chapters shown as tabs in the bar: every chapter after the intro. */
const TABS = CHAPTERS.map((c, i) => ({ ...c, i })).filter((c) => c.id !== 'top');

/**
 * The sticky top bar. On wider screens a pill glides to the chapter being read; on every screen a
 * thin line along the bottom fills as the story is read, and the menu button opens the chapter menu.
 */
export default function Header({ name, avatar, progress, active, resume, resumePdf }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackAfterMenuClose, setFeedbackAfterMenuClose] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const tabRefs = useRef<(HTMLElement | null)[]>([]);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  const scrolled = progress > 0.005;
  const onMenuCloseComplete = useCallback(() => {
    if (feedbackAfterMenuClose) {
      setFeedbackAfterMenuClose(false);
      setFeedbackOpen(true);
    } else {
      menuButton.current?.focus();
    }
  }, [feedbackAfterMenuClose]);
  const requestFeedback = () => {
    setFeedbackAfterMenuClose(true);
    setMenuOpen(false);
  };

  // Measure the active tab so the pill can slide to it. Re-measured on resize and when fonts load.
  useLayoutEffect(() => {
    const measure = () => {
      const tab = tabRefs.current[TABS.findIndex((t) => t.i === active)];
      setPill(tab ? { left: tab.offsetLeft, width: tab.offsetWidth } : null);
    };
    measure();
    window.addEventListener('resize', measure);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => window.removeEventListener('resize', measure);
  }, [active]);

  return (
    <Box
      component="header"
      sx={(theme) => ({
        position: 'sticky',
        top: 0,
        zIndex: 1100,
        bgcolor: alpha(colors.light.bg, 0.94),
        backdropFilter: 'saturate(1.4) blur(14px)',
        WebkitBackdropFilter: 'saturate(1.4) blur(14px)',
        '&::before': {
          content: '""',
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: '100%',
          height: '120px',
          background: 'inherit',
          backdropFilter: 'inherit',
          WebkitBackdropFilter: 'inherit',
          pointerEvents: 'none',
        },
        borderBottom: 1,
        borderColor: scrolled ? 'divider' : 'transparent',
        transition: `border-color ${dur.base} ${EASE}`,
        ...theme.applyStyles('dark', { bgcolor: alpha(colors.dark.bg, 0.9) }),
      })}
    >
      <Wrap sx={{ width: 1 }}>
        <Box
          component="nav"
          aria-label="Main"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: { xs: 0.5, md: 2 },
            height: { xs: 60, md: scrolled ? 60 : 76 },
            transition: `height ${dur.base} ${EASE}`,
            '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
          }}
        >
          <Typography
            component="a"
            href="#top"
            onClick={chapterClick('top')}
            sx={{
              mr: 'auto',
              minWidth: 0,
              minHeight: 44,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1.25,
              fontFamily: '"Space Grotesk", sans-serif',
              fontWeight: 700,
              fontSize: { xs: 16, md: 19 },
              letterSpacing: '-0.01em',
              color: 'text.primary',
              textDecoration: 'none',
              overflow: 'hidden',
            }}
          >
            {avatar ? (
              <Avatar src={avatar} alt="" aria-hidden="true" sx={{ width: 28, height: 28, flex: '0 0 auto', display: { xs: 'none', sm: 'flex' } }} />
            ) : null}
            <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {name}
            </Box>
          </Typography>

          <Box sx={{ position: 'relative', display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: 0.25 }}>
            <Box
              aria-hidden="true"
              sx={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: 0,
                width: pill?.width ?? 0,
                transform: `translateX(${pill?.left ?? 0}px)`,
                opacity: pill ? 1 : 0,
                borderRadius: shape.sm,
                bgcolor: 'action.selected',
                transition: `transform ${dur.slow} ${EASE}, width ${dur.slow} ${EASE}, opacity ${dur.base} ${EASE}`,
                '@media (prefers-reduced-motion: reduce)': { transition: `opacity ${dur.fast}` },
              }}
            />
            {TABS.map((t, n) => (
              <ButtonBase
                key={t.id}
                ref={(el) => {
                  tabRefs.current[n] = el;
                }}
                component="a"
                href={`#${t.id}`}
                aria-current={active === t.i ? 'location' : undefined}
                onClick={chapterClick(t.id)}
                sx={{
                  position: 'relative',
                  px: 1.75,
                  minHeight: size.touch,
                  borderRadius: shape.sm,
                  fontSize: 15,
                  fontWeight: 500,
                  color: active === t.i ? 'text.primary' : 'text.secondary',
                  transition: `color ${dur.fast} ${EASE}`,
                  '&:hover': { color: 'text.primary' },
                }}
              >
                {t.label}
              </ButtonBase>
            ))}
          </Box>

          {resume || resumePdf ? (
            <ResumeMenu pdf={resumePdf} docx={resume} label="Resume" look="nav" ariaLabel="Download resume" />
          ) : null}
          <ThemeToggle sx={{ borderColor: 'divider' }} />
          <IconButton
            ref={menuButton}
            aria-label="Open the chapter menu"
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            sx={{ width: 44, height: 44, border: 1, borderColor: 'divider', color: 'text.primary' }}
          >
            <MenuGlyph />
          </IconButton>
        </Box>
      </Wrap>

      {/* Reading progress along the bottom edge of the bar. */}
      <Box
        aria-hidden="true"
        sx={{ position: 'absolute', left: 0, right: 0, bottom: -1, height: 2, transformOrigin: 'left', transform: `scaleX(${progress})`, bgcolor: 'primary.main' }}
      />

      <ChapterMenu
        open={menuOpen}
        active={active}
        onClose={() => setMenuOpen(false)}
        onCloseComplete={onMenuCloseComplete}
        onFeedback={requestFeedback}
      />
      <FeedbackButton variant="dialog" open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </Box>
  );
}

function MenuGlyph() {
  return (
    <Box component="svg" viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
      <path d="M4 8h16M4 16h10" />
    </Box>
  );
}
