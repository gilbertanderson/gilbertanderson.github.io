import { useEffect, useState } from 'react';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { goToChapter, prefersReducedMotion } from '../motion';
import { mono, shape } from '../theme';

type Props = { name: string; avatar?: string | null; tagline: string; projectCount: number };

/** True once the profile has reached the reading line, so the Skip control can leave. */
function usePastIntro() {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const measure = () => {
      const top = document.getElementById('top');
      setPast(!!top && top.getBoundingClientRect().top <= window.innerHeight * 0.45);
    };
    measure();
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, []);
  return past;
}

/**
 * The page opening: a tall section whose sticky title sits over the 3D tunnel of project screenshots
 * while you scroll through it. Decorative (the profile below says the same things as real content),
 * so it is hidden from screen readers. Until WebGL draws behind it, it keeps a solid dark background
 * so the white title stays readable. Pointer users get a Skip control; keyboard users use Skip intro.
 */
export default function TunnelIntro({ name, avatar, tagline, projectCount }: Props) {
  const [still] = useState(() => prefersReducedMotion());
  const past = usePastIntro();
  // Reduced motion: one viewport. Phones: shorter than desktop so the profile is one skip away.
  const height = still ? '100vh' : { xs: '130vh', md: '260vh' };

  return (
    <>
      <Box
        component="section"
        id="intro"
        aria-hidden="true"
        sx={{ position: 'relative', height, bgcolor: '#050608', '[data-v3-gl="on"] &': { bgcolor: 'transparent' } }}
      >
        <Box
          sx={{
            position: 'sticky',
            top: 0,
            height: '100vh',
            display: 'grid',
            placeItems: 'center',
            textAlign: 'center',
            px: 3,
            color: '#F4F4F1',
            // A dark pool in the middle keeps the title readable over the screenshots on the walls.
            // Dense enough across the text that it stays 4.5:1 or better once the tunnel has faded to the page.
            background: 'radial-gradient(60vmax 46vmax at 50% 50%, rgba(5,6,8,0.92), rgba(5,6,8,0.9) 62%, transparent 100%)',
          }}
        >
          <Box>
            {avatar ? <Avatar src={avatar} alt="" sx={{ width: 64, height: 64, mx: 'auto', mb: 2.5 }} /> : null}
            <Typography sx={{ fontFamily: mono, fontSize: 12, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#A9AAA4', mb: 2.5 }}>
              {still ? `${projectCount} projects` : `${projectCount} projects · scroll to fly through`}
            </Typography>
            <Typography
              component="p"
              sx={{ fontFamily: '"Space Grotesk", sans-serif', fontWeight: 700, fontSize: { xs: 44, sm: 72, md: 104 }, lineHeight: 0.95, letterSpacing: '-0.04em' }}
            >
              {name}
            </Typography>
            <Typography sx={{ mt: 2.5, fontSize: { xs: 16, md: 20 }, color: '#D4D5D0', maxWidth: 560, mx: 'auto' }}>{tagline}</Typography>
            {/* Equal side columns keep the bar on the centre line although the two words differ in width. */}
            <Box sx={{ mt: 6, display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', columnGap: 2.5, fontFamily: mono, fontSize: { xs: 14, md: 18 }, letterSpacing: '0.14em', textTransform: 'uppercase' }}>
              <Box component="span" sx={{ textAlign: 'right' }}>Design</Box>
              <Box sx={{ width: '1px', height: 56, bgcolor: 'rgba(244,244,241,0.5)' }} />
              <Box component="span" sx={{ textAlign: 'left' }}>Build</Box>
            </Box>
          </Box>
        </Box>
      </Box>
      {/* Sibling of the decorative section so the control is not aria-hidden; keyboard users also have Skip intro. */}
      {!still && !past ? (
        <Box
          sx={{
            position: 'fixed',
            left: '50%',
            transform: 'translateX(-50%)',
            // Sit above the guided tour bar when it is also on screen.
            bottom: 'calc(88px + env(safe-area-inset-bottom))',
            zIndex: 1002,
            '@media print': { display: 'none' },
          }}
        >
          <ButtonBase
            onClick={() => goToChapter('top')}
            sx={{
              minHeight: 44,
              px: 2,
              borderRadius: shape.sm,
              fontFamily: mono,
              fontSize: 12,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: '#F4F4F1',
              bgcolor: 'rgba(5,6,8,0.72)',
              border: '1px solid rgba(244,244,241,0.35)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
            }}
          >
            Skip intro
          </ButtonBase>
        </Box>
      ) : null}
    </>
  );
}
