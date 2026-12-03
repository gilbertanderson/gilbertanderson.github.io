import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { Stat } from '../client/siteApi';
import { EASE, prefersReducedMotion, useInView } from '../motion';
import { mono } from '../theme';
import Section from './Section';

const srOnly = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' } as const;

/** Counts a figure like "15+" up from zero the first time it is seen. Words such as "TS/SCI" just appear. */
function CountUp({ value, run }: { value: string; run: boolean }) {
  const match = /^(\d+)(.*)$/.exec(value);
  const target = match ? Number(match[1]) : 0;
  const [n, setN] = useState(() => (match && !prefersReducedMotion() ? 0 : target));
  useEffect(() => {
    if (!run || !match || prefersReducedMotion()) {
      setN(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1600);
      setN(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, target]);
  if (!match) return <>{value}</>;
  return (
    <>
      <Box component="span" sx={srOnly}>{value}</Box>
      <Box component="span" aria-hidden="true">{n}{match[2]}</Box>
    </>
  );
}

/** Chapter 03: the headline figures from the resume, shown as large numbers that count up. */
export default function Stats({ stats }: { stats: Stat[] }) {
  const [ref, seen] = useInView<HTMLDListElement>(0.2);
  return (
    <Section id="numbers" title="In numbers" n="Chapter 03">
      <Box
        ref={ref}
        component="dl"
        aria-label="By the numbers"
        sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' }, gap: { xs: 2, md: 2.5 } }}
      >
        {stats.map((s, i) => (
          <Box
            key={s.label}
            sx={{
              position: 'relative',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column-reverse',
              justifyContent: 'flex-end',
              gap: 1,
              p: { xs: 2.5, md: 3 },
              borderRadius: '10px',
              border: 1,
              borderColor: 'divider',
              bgcolor: 'background.paper',
              opacity: seen ? 1 : 0,
              transform: seen ? 'none' : 'translateY(24px)',
              transition: `opacity 600ms ${EASE} ${i * 90}ms, transform 800ms ${EASE} ${i * 90}ms`,
              '@media (prefers-reduced-motion: reduce)': { opacity: 1, transform: 'none', transition: 'none' },
              // A bar along the top that sweeps across as the card arrives.
              '&::before': {
                content: '""',
                position: 'absolute',
                left: 0,
                top: 0,
                height: 3,
                width: 1,
                bgcolor: 'primary.main',
                transformOrigin: 'left',
                transform: seen ? 'scaleX(1)' : 'scaleX(0)',
                transition: `transform 1200ms ${EASE} ${300 + i * 90}ms`,
              },
            }}
          >
            <Typography component="dt" sx={{ fontSize: 15, color: 'text.secondary', lineHeight: 1.45 }}>
              {s.label}
            </Typography>
            <Typography component="dd" sx={{ m: 0, fontFamily: '"Space Grotesk", sans-serif', fontWeight: 600, letterSpacing: '-0.03em', fontSize: { xs: 48, md: 60 }, lineHeight: 1, color: 'text.primary', fontVariantNumeric: 'tabular-nums' }}>
              <CountUp value={s.value} run={seen} />
            </Typography>
          </Box>
        ))}
      </Box>
      <Typography sx={{ mt: 2, fontFamily: mono, fontSize: 12, color: 'text.secondary' }}>Figures from my resume.</Typography>
    </Section>
  );
}
