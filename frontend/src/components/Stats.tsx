import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';
import type { Stat } from '../client/siteApi';
import { useScrollProgress } from '../motion';
import { mono } from '../theme';
import Section from './Section';

// px units on purpose: in MUI sx a bare 1 means 100%.
const srOnly = { position: 'absolute', width: '1px', height: '1px', m: '-1px', p: 0, border: 0, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' } as const;
const HUES = ['#0B63CE', '#D9822B', '#0F9D7A', '#C2407A', '#7C4DDB'];
const NUMERIC = /^(\d+)(.*)$/;

/**
 * A figure tied to scroll: "15+" counts up as the row scrolls into view and back down if you scroll
 * back. Screen readers always get the final value; the animated copy is hidden from them.
 */
function Scrubbed({ value, t }: { value: string; t: number }) {
  const match = NUMERIC.exec(value)!;
  const eased = 1 - Math.pow(1 - t, 3);
  return (
    <>
      <Box component="span" sx={srOnly}>{value}</Box>
      <Box component="span" aria-hidden="true">{`${Math.round(Number(match[1]) * eased)}${t > 0.92 ? match[2] : ''}`}</Box>
    </>
  );
}

/** Chapter 03: the resume's headline figures in one compact row, plus credentials as small badges. */
export default function Stats({ stats }: { stats: Stat[] }) {
  // Finish counting by the time the row is a little past the middle of the screen.
  const [ref, t] = useScrollProgress<HTMLDListElement>(0.6);
  const figures = stats.filter((s) => NUMERIC.test(s.value));
  const badges = stats.filter((s) => !NUMERIC.test(s.value));
  return (
    <Section id="numbers" title="In numbers" n="Chapter 03">
      <Box
        ref={ref}
        component="dl"
        aria-label="By the numbers"
        sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: `repeat(${Math.min(figures.length, 4)}, minmax(0, 1fr))` }, gap: { xs: '28px 20px', md: 4 } }}
      >
        {figures.map((s, i) => {
          const hue = HUES[i % HUES.length];
          return (
            <Box key={s.label} sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              <Typography component="dt" sx={{ order: 3, mt: 1, fontSize: { xs: 14, md: 15 }, lineHeight: 1.4, color: 'text.secondary' }}>
                {s.label}
              </Typography>
              <Typography component="dd" sx={{ order: 1, m: 0, fontFamily: '"Space Grotesk", sans-serif', fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 1, fontSize: 'clamp(40px, 6vw, 64px)', fontVariantNumeric: 'tabular-nums', color: 'text.primary' }}>
                <Scrubbed value={s.value} t={t} />
              </Typography>
              <Box aria-hidden="true" sx={{ order: 2, mt: 1.25, height: 4, borderRadius: 2, bgcolor: alpha(hue, 0.18), overflow: 'hidden' }}>
                <Box sx={{ height: 1, width: 1, bgcolor: hue, transformOrigin: 'left', transform: `scaleX(${t})` }} />
              </Box>
            </Box>
          );
        })}
      </Box>
      {badges.length ? (
        <Box component="ul" aria-label="Credentials" sx={{ listStyle: 'none', m: 0, mt: 4, p: 0, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {badges.map((s) => (
            <Box component="li" key={s.label} sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.75, border: 1, borderColor: 'divider', borderRadius: 99, fontSize: 14, color: 'text.secondary' }}>
              <Box component="strong" sx={{ fontFamily: mono, fontWeight: 500, color: 'text.primary' }}>{s.value}</Box>
              {s.label}
            </Box>
          ))}
        </Box>
      ) : null}
    </Section>
  );
}
