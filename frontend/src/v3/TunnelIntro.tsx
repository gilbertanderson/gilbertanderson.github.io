import { useEffect, useState } from 'react';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { prefersReducedMotion } from '../motion';
import { mono } from '../theme';

type Props = { name: string; avatar?: string | null; tagline: string; projectCount: number };

const AUTO_SCROLL_DELAY = 10_000;

/**
 * The page opening: a tall section whose sticky title sits over the 3D tunnel of project screenshots
 * while you scroll through it. Decorative (the profile below says the same things as real content),
 * so it is hidden from screen readers. Until WebGL draws behind it, it keeps a solid dark background
 * so the white title stays readable.
 */
export default function TunnelIntro({ name, avatar, tagline, projectCount }: Props) {
  const [still] = useState(() => prefersReducedMotion());
  // Reduced motion: one viewport. Interviewers needed about four scrolls to get through the old
  // 260vh (130vh on phones), so the tunnel is now a short fly-through and the profile is close behind.
  const height = still ? '100vh' : { xs: '110vh', md: '160vh' };

  useEffect(() => {
    if (window.scrollY > 0 || (window.location.hash && !['#top', '#intro'].includes(window.location.hash))) return;

    let timer: number;
    const cleanup = () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', cancel);
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('touchstart', cancel);
      window.removeEventListener('keydown', cancel);
      window.removeEventListener('pointerdown', cancel);
    };
    const cancel = () => cleanup();
    timer = window.setTimeout(() => {
      cleanup();
      if (window.scrollY > 0) return;
      document.getElementById('featured')?.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      });
    }, AUTO_SCROLL_DELAY);

    window.addEventListener('scroll', cancel, { passive: true });
    window.addEventListener('wheel', cancel, { passive: true });
    window.addEventListener('touchstart', cancel, { passive: true });
    window.addEventListener('keydown', cancel);
    window.addEventListener('pointerdown', cancel);
    return cleanup;
  }, []);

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
            <Box sx={{ mt: 6, display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', columnGap: 2.5, fontFamily: mono, fontSize: { xs: 14, md: 18 }, letterSpacing: '0.14em', textTransform: 'uppercase', '&:hover > span': { fontWeight: 700 } }}>
              <Box component="span" sx={{ textAlign: 'right', color: 'primary.main' }}>Design</Box>
              <Box sx={{ width: '1px', height: 56, bgcolor: 'rgba(244,244,241,0.5)' }} />
              <Box component="span" sx={{ textAlign: 'left', color: 'secondary.main' }}>Build</Box>
            </Box>
          </Box>
        </Box>
      </Box>
    </>
  );
}
