import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { mono } from '../theme';
import Build from './Build';
import Reveal from './Reveal';
import Wrap from './Wrap';

type Props = { id: string; title: string; n: string; action?: ReactNode; children: ReactNode };

/**
 * One chapter of the story: a label such as "Chapter 03" and a large title on the left, content on
 * the right. The title block and the content each rise into place as they scroll into view.
 */
export default function Section({ id, title, n, action, children }: Props) {
  return (
    <Box component="section" id={id} aria-labelledby={`${id}-h`} sx={{ position: 'relative', borderTop: 1, borderColor: 'divider', scrollMarginTop: '60px' }}>
      <Wrap sx={{ py: { xs: 8, md: 12 }, display: 'flex', flexWrap: 'wrap', gap: '32px 48px' }}>
        {/* Wide enough for "Experience" at full size, so long titles never break mid-word. */}
        <Reveal sx={{ flex: '0 0 260px' }}>
          <Box sx={{ position: { md: 'sticky' }, top: { md: 96 } }}>
            <Typography sx={{ fontFamily: mono, fontSize: 13, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'primary.main', mb: 1.25, display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box component="span" aria-hidden="true" sx={{ width: 24, height: '1.5px', bgcolor: 'primary.main' }} />
              {n}
            </Typography>
            <Typography variant="h2" component="h2" id={`${id}-h`}>{title}</Typography>
            {action ? <Box sx={{ mt: 2 }}>{action}</Box> : null}
          </Box>
        </Reveal>
        <Reveal delay={120} sx={{ flex: '1 1 560px', minWidth: 0 }}>
          <Build seed={id.length}>{children}</Build>
        </Reveal>
      </Wrap>
    </Box>
  );
}
