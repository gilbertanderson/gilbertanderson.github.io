import { alpha } from '@mui/material/styles';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { BAND_ALPHA, BANDS_ON, INV } from './Contact';
import FeedbackButton from './FeedbackButton';
import Wrap from './Wrap';

/** `barRoom` leaves space under the text for a floating bar that stays on wide screens too. */
export default function Footer({ name, barRoom = false }: { name: string; barRoom?: boolean }) {
  return (
    <Box
      component="footer"
      data-blocks-band=""
      sx={(theme) => ({ bgcolor: INV.bg, color: INV.mut, borderTop: 1, borderColor: INV.line, [`${BANDS_ON} &`]: { bgcolor: alpha(INV.bg, BAND_ALPHA) }, ...theme.applyStyles('dark', { bgcolor: INV.bgDark, [`${BANDS_ON} &`]: { bgcolor: alpha(INV.bgDark, BAND_ALPHA) } }) })}
    >
      <Wrap sx={{ pt: 3.5, pb: { xs: 14, lg: barRoom ? 12 : 3.5 } }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={1.5}>
          <Typography variant="body2">© {new Date().getFullYear()} {name}</Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} useFlexGap sx={{ flexWrap: 'wrap', alignItems: { xs: 'flex-start', sm: 'center' }, gap: '4px 16px' }}>
            <Typography variant="body2">Built with React, MUI, TypeScript &amp; FastAPI · Hosted on GitHub Pages</Typography>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Link href="#contact" color="inherit" underline="always" sx={{ minHeight: 44, display: 'inline-flex', alignItems: 'center', textUnderlineOffset: '3px' }}>Contact Us</Link>
              <FeedbackButton />
            </Stack>
          </Stack>
        </Stack>
      </Wrap>
    </Box>
  );
}
