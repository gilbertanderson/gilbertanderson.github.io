import type { Meta, StoryObj } from '@storybook/react-vite';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Link from '@mui/material/Link';
import raw from '../design/tokens';
import { REIGN, SITES } from '../design/sites';
import { fonts } from '../design/tokens';

/** The sites that share this design system, and how each one gets the tokens. */
const meta: Meta = { title: 'Foundations/Sites', parameters: { layout: 'padded' } };
export default meta;

const value = (token: string, mode: 'light' | 'dark') => {
  const [group, key] = token.split('.');
  const g = (group === 'inverse' ? raw.color.inverse : raw.color[mode]) as Record<string, { $value: string }>;
  return g[key]?.$value ?? '';
};
const cell = { borderBottom: '1px solid', borderColor: 'divider', p: 1, textAlign: 'left', verticalAlign: 'top' } as const;

export const Overview: StoryObj = {
  render: () => (
    <Box sx={{ display: 'grid', gap: 4, maxWidth: 960 }}>
      <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 1 }}>
        {SITES.map((s) => (
          <li key={s.name}>
            <Link href={s.url}>{s.name}</Link>: {s.how}
          </li>
        ))}
      </Box>
      <Box>
        <Typography variant="h3" component="h2" sx={{ mb: 1 }}>Reign Property Holdings mapping</Typography>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Reign keeps its own custom-property names. Each must hold the token's value in both schemes; its test suite checks this.
          Sites that can start fresh should link <code>gilbertanderson.com/design/tokens.css</code> and use the <code>--ga-*</code> names instead.
        </Typography>
        <Box component="table" aria-label="Token to Reign CSS mapping" sx={{ borderCollapse: 'collapse', width: 1, fontSize: 14 }}>
          <thead>
            <tr>{['Token', 'Reign', 'Light', 'Dark', 'Note'].map((h) => <Box component="th" scope="col" key={h} sx={cell}>{h}</Box>)}</tr>
          </thead>
          <tbody>
            {REIGN.map((r) => (
              <tr key={r.token + r.reign}>
                <Box component="td" sx={{ ...cell, fontFamily: fonts.mono }}>{r.token}</Box>
                <Box component="td" sx={{ ...cell, fontFamily: fonts.mono }}>{r.reign}</Box>
                <Box component="td" sx={{ ...cell, fontFamily: fonts.mono }}>{value(r.token, 'light')}</Box>
                <Box component="td" sx={{ ...cell, fontFamily: fonts.mono }}>{value(r.token, 'dark')}</Box>
                <Box component="td" sx={cell}>{r.note ?? ''}</Box>
              </tr>
            ))}
          </tbody>
        </Box>
      </Box>
    </Box>
  ),
};
