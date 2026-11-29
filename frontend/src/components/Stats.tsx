import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { Stat } from '../client/siteApi';
import { mono } from '../theme';

/** A light row of headline figures taken from the resume. */
export default function Stats({ stats }: { stats: Stat[] }) {
  return (
    <Box
      component="dl"
      aria-label="By the numbers"
      sx={{ m: 0, mb: 6, display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)' }, columnGap: { xs: 3, md: 5 }, rowGap: { xs: 3, md: 4 } }}
    >
      {stats.map((s) => (
        <Box key={s.label} sx={{ display: 'flex', flexDirection: 'column-reverse', justifyContent: 'flex-end', gap: 0.5, pl: 1.5, borderLeft: 2, borderColor: 'primary.main' }}>
          <Typography component="dt" sx={{ fontSize: 13, color: 'text.secondary', lineHeight: 1.45 }}>
            {s.label}
          </Typography>
          <Typography component="dd" sx={{ m: 0, fontFamily: mono, fontWeight: 500, fontSize: { xs: 24, md: 28 }, lineHeight: 1.1, color: 'text.primary' }}>
            {s.value}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}
