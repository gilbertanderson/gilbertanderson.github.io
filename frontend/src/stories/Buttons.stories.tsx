import type { Meta, StoryObj } from '@storybook/react-vite';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { colors, fonts } from '../design/tokens';

/**
 * Primary action buttons: solid ink at rest, accent blue while the pointer is over them.
 * The hover colors are the tokens color.primary-hover and color.primary-hover-ink (light and dark),
 * which design2code writes into the MUI palette and into theme.css as --color-primary-hover and
 * --color-primary-hover-contrast. The rule covers every contained button: the Resume menu, the
 * StrikeWorks "Start a project" call to action, the tour's next button, and Reign's .btn-primary.
 */
const meta: Meta = { title: 'Foundations/Buttons', parameters: { layout: 'padded' } };
export default meta;

const row = (label: string, value: string) => (
  <Typography key={label} sx={{ fontFamily: fonts.mono, fontSize: 14 }}>{label}: {value}</Typography>
);

export const PrimaryHover: StoryObj = {
  name: 'Primary button hover',
  render: () => (
    <Box component="section" aria-label="Primary button hover rule" sx={{ display: 'grid', gap: 3, maxWidth: 720 }}>
      <Typography component="h2" variant="h2">Primary action buttons</Typography>
      <Typography>
        A primary action button is solid ink with a page-colored label. While the pointer is over it, it turns the accent blue, and it goes back to ink when the pointer leaves, even while it has keyboard focus or its menu is open. The label on the hover fill keeps at least 4.5:1 contrast in light and dark.
      </Typography>
      <Stack direction="row" spacing={2} sx={{ flexWrap: 'wrap' }}>
        <Button variant="contained" size="large">Primary action</Button>
        <Button variant="contained">Primary action</Button>
        <Button variant="outlined">Secondary action</Button>
      </Stack>
      <Box sx={{ display: 'grid', gap: 0.5 }}>
        {row('light: color.primary-hover', colors.light['primary-hover'])}
        {row('light: color.primary-hover-ink', colors.light['primary-hover-ink'])}
        {row('dark: color.primary-hover', colors.dark['primary-hover'])}
        {row('dark: color.primary-hover-ink', colors.dark['primary-hover-ink'])}
        {row('CSS', '--color-primary-hover, --color-primary-hover-contrast')}
      </Box>
    </Box>
  ),
};
