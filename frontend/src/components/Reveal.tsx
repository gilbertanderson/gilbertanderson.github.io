import type { ReactNode } from 'react';
import Box, { type BoxProps } from '@mui/material/Box';
import { EASE, useInView } from '../motion';
import { dur } from '../theme';

type Props = BoxProps & { children: ReactNode; delay?: number; y?: number; scale?: number };

/** Fades and lifts its children in the first time they scroll into view. */
export default function Reveal({ children, delay = 0, y = 28, scale = 1, sx, ...rest }: Props) {
  const [ref, seen] = useInView<HTMLDivElement>();
  return (
    <Box
      ref={ref}
      {...rest}
      sx={[
        {
          opacity: seen ? 1 : 0,
          transform: seen ? 'none' : `translateY(${y}px) scale(${scale})`,
          transition: `opacity ${dur.fade} ${EASE} ${delay}ms, transform ${dur.rise} ${EASE} ${delay}ms`,
          '@media (prefers-reduced-motion: reduce)': { opacity: 1, transform: 'none', transition: 'none' },
          '@media print': { opacity: 1, transform: 'none', transition: 'none' },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </Box>
  );
}
