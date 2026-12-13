import Box from '@mui/material/Box';
import { size } from '../design/tokens';
import { shape } from '../theme';

/** The "Skip to content" link: off screen until it takes keyboard focus (WCAG 2.4.1). Uses the shared focus ring. */
export default function SkipLink({ href = '#main', children = 'Skip to content' }: { href?: string; children?: string }) {
  return (
    <Box
      component="a"
      href={href}
      sx={{
        position: 'absolute', left: 8, top: -64, zIndex: 2000,
        display: 'inline-flex', alignItems: 'center', minHeight: size.touch, px: 2,
        bgcolor: 'background.paper', color: 'text.primary', fontWeight: 600,
        border: 1, borderColor: 'divider', borderRadius: shape.sm,
        '&:focus': { top: 8 },
      }}
    >
      {children}
    </Box>
  );
}
