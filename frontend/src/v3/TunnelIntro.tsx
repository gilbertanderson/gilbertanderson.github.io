import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { mono } from '../theme';

type Props = { name: string; tagline: string; projectCount: number };

/**
 * The /v3/ opening: a tall section whose sticky title sits over the 3D tunnel of project screenshots
 * while you scroll through it. Decorative (the profile below says the same things as real content),
 * so it is hidden from screen readers. Until WebGL draws behind it, it keeps a solid dark background
 * so the white title stays readable.
 */
export default function TunnelIntro({ name, tagline, projectCount }: Props) {
  return (
    <Box
      component="section"
      id="intro"
      aria-hidden="true"
      sx={{ position: 'relative', height: { xs: '210vh', md: '260vh' }, bgcolor: '#050608', '[data-v3-gl="on"] &': { bgcolor: 'transparent' } }}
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
          background: 'radial-gradient(48vmax 34vmax at 50% 50%, rgba(5,6,8,0.86), rgba(5,6,8,0.55) 55%, transparent 80%)',
        }}
      >
        <Box>
          <Typography sx={{ fontFamily: mono, fontSize: 12, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#A9AAA4', mb: 2.5 }}>
            {projectCount} projects · scroll to fly through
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
  );
}
