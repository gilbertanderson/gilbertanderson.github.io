import type { ReactNode } from 'react';
import MuiLink from '@mui/material/Link';
import type { SxProps, Theme } from '@mui/material/styles';
import { ArrowUpRight } from './Icons';
import { size } from '../design/tokens';

type Props = { href: string; children: ReactNode; external?: boolean; download?: boolean; 'aria-label'?: string; sx?: SxProps<Theme> };

/** Underlined text link, the editorial replacement for outlined buttons. */
export default function TextLink({ href, children, external, download, sx, 'aria-label': ariaLabel }: Props) {
  return (
    <MuiLink
      href={href}
      underline="always"
      color="inherit"
      download={download}
      aria-label={ariaLabel}
      {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
      sx={[
        {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.75,
          minHeight: size.touch,
          fontWeight: 600,
          textDecorationColor: 'var(--mui-palette-divider)',
          '&:hover': { textDecorationColor: 'currentColor' },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
      {external ? <ArrowUpRight width={14} height={14} /> : null}
    </MuiLink>
  );
}
