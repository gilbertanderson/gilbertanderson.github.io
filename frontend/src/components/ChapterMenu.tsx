import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Modal from '@mui/material/Modal';
import Typography from '@mui/material/Typography';
import { CHAPTERS, EASE, goToChapter, prefersReducedMotion } from '../motion';
import { mono, dur, shape } from '../theme';
import ThemeToggle from './ThemeToggle';
import Wrap from './Wrap';

const TAGLINES: Record<string, string> = {
  top: 'Who I am',
  work: "What I've shipped",
  about: 'How I work',
  numbers: 'Ten years, by the numbers',
  story: 'From Geek Squad to UI lead and AI',
  experience: 'Every role, in order',
  tools: 'The toolkit',
  contact: "Let's talk",
};

/** Orphan sections kept out of the desktop tab strip but discoverable from the menu. */
const MORE = [
  { id: 'writing', label: 'Writing', tagline: 'Articles and case studies' },
  { id: 'built', label: 'How this is built', tagline: 'Behind the scenes' },
  { id: 'linkedin', label: 'LinkedIn', tagline: 'Recent posts' },
  { id: 'questions', label: 'Q&A', tagline: 'In my own words' },
] as const;

type Props = { open: boolean; active: number; onClose: () => void; /** When true, Preferences hosts the theme toggle (phones). */ showTheme?: boolean };

/**
 * A full-screen table of contents. It opens as a circle growing out of the menu button, then the
 * chapter titles rise in one after another. MUI's Modal traps focus and closes on Escape.
 * On phones the theme toggle lives here so the sticky bar stays Resume + Menu.
 */
export default function ChapterMenu({ open, active, onClose, showTheme = false }: Props) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (open) {
      setMounted(true);
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
      return () => cancelAnimationFrame(id);
    }
    setShown(false);
    const t = window.setTimeout(() => setMounted(false), prefersReducedMotion() ? 0 : 450);
    return () => window.clearTimeout(t);
  }, [open]);

  const jump = (id: string) => {
    onClose();
    // Let the menu start closing before the page moves underneath it.
    window.setTimeout(() => goToChapter(id), 120);
  };

  return (
    <Modal open={mounted} onClose={onClose} aria-label="Chapters" hideBackdrop>
      <Box
        sx={{
          position: 'fixed',
          inset: 0,
          overflowY: 'auto',
          bgcolor: 'background.default',
          // Origin sits on the trailing menu button (Resume may sit to its left on phones).
          clipPath: shown ? 'circle(150% at calc(100% - 40px) 38px)' : 'circle(0% at calc(100% - 40px) 38px)',
          transition: `clip-path ${dur.slow} ${EASE}`,
          outline: 'none',
          '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
        }}
      >
        <Wrap sx={{ minHeight: 1, display: 'flex', flexDirection: 'column', py: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: 44, mb: { xs: 3, md: 6 } }}>
            <Typography sx={{ fontFamily: mono, fontSize: 13, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}>
              Chapters
            </Typography>
            <IconButton aria-label="Close the chapter menu" onClick={onClose} sx={{ width: 44, height: 44, border: 1, borderColor: 'divider', color: 'text.primary' }}>
              <Box component="svg" viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </Box>
            </IconButton>
          </Box>
          <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: { xs: 1, md: 1.5 } }}>
            {CHAPTERS.map((c, i) => (
              <Box
                component="li"
                key={c.id}
                sx={{
                  opacity: shown ? 1 : 0,
                  transform: shown ? 'none' : 'translateY(32px)',
                  transition: `opacity ${dur.slow} ${EASE} ${shown ? 180 + i * 60 : 0}ms, transform ${dur.slow} ${EASE} ${shown ? 180 + i * 60 : 0}ms`,
                  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
                }}
              >
                <ButtonBase
                  component="a"
                  href={`#${c.id}`}
                  aria-current={i === active ? 'location' : undefined}
                  onClick={(e: React.MouseEvent) => {
                    e.preventDefault();
                    jump(c.id);
                  }}
                  sx={{
                    width: 1,
                    justifyContent: 'flex-start',
                    alignItems: 'baseline',
                    gap: { xs: 2, md: 3 },
                    py: 0.5,
                    textAlign: 'left',
                    borderRadius: shape.sm,
                    '& .title': { transition: `transform ${dur.base} ${EASE}, color ${dur.fast}` },
                    '&:hover .title, &.Mui-focusVisible .title': { transform: 'translateX(12px)', color: c.hue },
                  }}
                >
                  <Typography component="span" sx={{ fontFamily: mono, fontSize: 14, color: 'text.secondary', minWidth: 28 }}>
                    {String(i).padStart(2, '0')}
                  </Typography>
                  <Box component="span" sx={{ display: 'flex', flexDirection: 'column' }}>
                    <Typography
                      component="span"
                      className="title"
                      sx={{
                        fontFamily: '"Space Grotesk", sans-serif',
                        fontWeight: 600,
                        letterSpacing: '-0.03em',
                        lineHeight: 1,
                        fontSize: 'clamp(34px, min(8vw, 8.5vh), 96px)',
                        color: i === active ? 'primary.main' : 'text.primary',
                      }}
                    >
                      {c.label}
                    </Typography>
                    <Typography component="span" sx={{ fontSize: 14, color: 'text.secondary', mt: 0.75 }}>
                      {TAGLINES[c.id]}
                    </Typography>
                  </Box>
                </ButtonBase>
              </Box>
            ))}
          </Box>

          <Box sx={{ mt: { xs: 4, md: 6 }, pt: 3, borderTop: 1, borderColor: 'divider' }}>
            <Typography sx={{ fontFamily: mono, fontSize: 13, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary', mb: 1.5 }}>
              More
            </Typography>
            <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              {MORE.map((item) => (
                <Box component="li" key={item.id}>
                  <ButtonBase
                    component="a"
                    href={`#${item.id}`}
                    onClick={(e: React.MouseEvent) => {
                      e.preventDefault();
                      jump(item.id);
                    }}
                    sx={{
                      width: 1,
                      justifyContent: 'flex-start',
                      alignItems: 'baseline',
                      gap: 2,
                      py: 1,
                      minHeight: 44,
                      textAlign: 'left',
                      borderRadius: shape.sm,
                      '&:hover, &.Mui-focusVisible': { bgcolor: 'action.hover' },
                    }}
                  >
                    <Box component="span" sx={{ display: 'flex', flexDirection: 'column' }}>
                      <Typography component="span" sx={{ fontWeight: 600, fontSize: 18, letterSpacing: '-0.02em' }}>
                        {item.label}
                      </Typography>
                      <Typography component="span" sx={{ fontSize: 13, color: 'text.secondary' }}>
                        {item.tagline}
                      </Typography>
                    </Box>
                  </ButtonBase>
                </Box>
              ))}
            </Box>
          </Box>

          {showTheme ? (
            <Box
              sx={{
                display: 'flex',
                mt: 'auto',
                pt: 4,
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 2,
                borderTop: 1,
                borderColor: 'divider',
              }}
            >
              <Typography sx={{ fontFamily: mono, fontSize: 13, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}>
                Preferences
              </Typography>
              <ThemeToggle sx={{ borderColor: 'divider' }} />
            </Box>
          ) : null}
        </Wrap>
      </Box>
    </Modal>
  );
}
