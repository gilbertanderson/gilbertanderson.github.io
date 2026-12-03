import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';
import type { Stat } from '../client/siteApi';
import { useScrollProgress } from '../motion';
import { mono } from '../theme';
import Wrap from './Wrap';

const srOnly = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' } as const;
const HUES = ['#0B63CE', '#D9822B', '#0F9D7A', '#C2407A', '#7C4DDB', '#0B63CE'];

/**
 * A figure tied to scroll: "15+" counts up as its moment scrolls into the middle of the screen and
 * counts back down if you scroll back. Words such as "TS/SCI" type in letter by letter instead.
 * Screen readers always get the final value; the animated text is hidden from them.
 */
function Scrubbed({ value, t }: { value: string; t: number }) {
  const match = /^(\d+)(.*)$/.exec(value);
  const eased = 1 - Math.pow(1 - t, 3);
  const shown = match ? `${Math.round(Number(match[1]) * eased)}${t > 0.92 ? match[2] : ''}` : value.slice(0, Math.max(1, Math.ceil(value.length * eased)));
  return (
    <>
      <Box component="span" sx={srOnly}>{value}</Box>
      <Box component="span" aria-hidden="true">{shown}</Box>
    </>
  );
}

function Moment({ stat, index }: { stat: Stat; index: number }) {
  // Finish counting by the time the moment reaches the middle of the screen.
  const [ref, t] = useScrollProgress<HTMLDivElement>(0.55);
  const hue = HUES[index % HUES.length];
  const right = index % 2 === 1;
  return (
    <Box
      ref={ref}
      sx={{ minHeight: { xs: '62svh', md: '72svh' }, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: { xs: 'flex-start', md: right ? 'flex-end' : 'flex-start' }, textAlign: { xs: 'left', md: right ? 'right' : 'left' } }}
    >
      <Typography component="dt" sx={{ order: 3, mt: 2, maxWidth: '24ch', fontFamily: '"Space Grotesk", sans-serif', fontWeight: 500, fontSize: 'clamp(22px, 2.6vw, 32px)', lineHeight: 1.25, letterSpacing: '-0.01em', color: 'text.secondary', transform: `translateY(${Math.round((1 - t) * 24)}px)` }}>
        {stat.label}
      </Typography>
      <Typography component="dd" sx={{ order: 1, m: 0, fontFamily: '"Space Grotesk", sans-serif', fontWeight: 700, letterSpacing: '-0.05em', lineHeight: 0.9, fontSize: 'clamp(96px, 20vw, 260px)', fontVariantNumeric: 'tabular-nums', color: 'text.primary' }}>
        <Scrubbed value={stat.value} t={t} />
      </Typography>
      <Box aria-hidden="true" sx={{ order: 2, mt: 2.5, height: 6, width: 'min(100%, 520px)', borderRadius: 3, bgcolor: alpha(hue, 0.18), overflow: 'hidden' }}>
        <Box sx={{ height: 1, width: 1, bgcolor: hue, transformOrigin: right ? 'right' : 'left', transform: `scaleX(${t})` }} />
      </Box>
    </Box>
  );
}

/** Chapter 03, a "Wrapped"-style run of the resume's headline figures, one full-screen moment each. */
export default function Stats({ stats }: { stats: Stat[] }) {
  return (
    <Box component="section" id="numbers" aria-labelledby="numbers-h" sx={{ position: 'relative', borderTop: 1, borderColor: 'divider', scrollMarginTop: '60px' }}>
      <Wrap sx={{ pt: { xs: 8, md: 12 } }}>
        <Typography sx={{ fontFamily: mono, fontSize: 13, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'primary.main', mb: 1.25, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box component="span" aria-hidden="true" sx={{ width: 24, height: '1.5px', bgcolor: 'primary.main' }} />
          Chapter 03
        </Typography>
        <Typography variant="h2" component="h2" id="numbers-h" sx={{ fontSize: { xs: '2.25rem', md: '2.75rem' } }}>
          In numbers
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 1.5, maxWidth: '60ch' }}>
          Ten years, wrapped. Keep scrolling.
        </Typography>
        <Box component="dl" aria-label="By the numbers" sx={{ m: 0, pb: { xs: 4, md: 8 } }}>
          {stats.map((s, i) => (
            <Moment key={s.label} stat={s} index={i} />
          ))}
        </Box>
        <Typography sx={{ pb: 6, fontFamily: mono, fontSize: 12, color: 'text.secondary' }}>Figures from my resume.</Typography>
      </Wrap>
    </Box>
  );
}
