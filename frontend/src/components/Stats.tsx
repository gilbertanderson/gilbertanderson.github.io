import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';
import type { Stat } from '../client/siteApi';
import { useScrollProgress } from '../motion';
import { hues } from '../design/tokens';
import Section from './Section';

// px units on purpose: in MUI sx a bare 1 means 100%.
const srOnly = { position: 'absolute', width: '1px', height: '1px', m: '-1px', p: 0, border: 0, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' } as const;
const HUES = [hues.blue, hues.orange, hues.teal, hues.magenta, hues.violet];
const NUMERIC = /^(\d+)(.*)$/;

/** A stat with a number to count up, as opposed to a credential like TS/SCI, which is shown beside the name. */
export const isFigure = (s: Stat) => NUMERIC.test(s.value);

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

/** Chapter 03: the resume's headline figures in one compact row. */
export default function Stats({ stats }: { stats: Stat[] }) {
  // Finish counting by the time the row is a little past the middle of the screen.
  const [ref, t] = useScrollProgress<HTMLDListElement>(0.6);
  const figures = stats.filter(isFigure);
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
            // Each figure sizes to its own column, so "1000+" never runs into the next one.
            <Box key={s.label} sx={{ display: 'flex', flexDirection: 'column', minWidth: 0, containerType: 'inline-size' }}>
              <Typography component="dt" sx={{ order: 3, mt: 1, fontSize: { xs: 14, md: 15 }, lineHeight: 1.4, color: 'text.secondary' }}>
                {s.label}
              </Typography>
              <Typography component="dd" sx={{ order: 1, m: 0, fontFamily: '"Space Grotesk", sans-serif', fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 1, fontSize: 'clamp(32px, 30cqi, 64px)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', color: 'text.primary' }}>
                <Scrubbed value={s.value} t={t} />
              </Typography>
              <Box aria-hidden="true" sx={{ order: 2, mt: 1.25, height: 4, borderRadius: 2, bgcolor: alpha(hue, 0.18), overflow: 'hidden' }}>
                <Box sx={{ height: 1, width: 1, bgcolor: hue, transformOrigin: 'left', transform: `scaleX(${t})` }} />
              </Box>
            </Box>
          );
        })}
      </Box>
    </Section>
  );
}
