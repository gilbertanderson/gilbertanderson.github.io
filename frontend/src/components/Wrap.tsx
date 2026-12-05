import { useContext } from 'react';
import Box, { type BoxProps } from '@mui/material/Box';
import { BuildContext } from './Build';
import { BOARD_LANE, LANE_MIN } from './wall';

/** Moves the column over to leave the right of the screen to the board. */
const beside = {
  [`@media screen and (min-width: ${LANE_MIN}px)`]: {
    maxWidth: `min(1240px, calc(100% - ${BOARD_LANE}))`,
    marginLeft: `max(0px, calc((100% - ${BOARD_LANE} - 1240px) / 2))`,
    marginRight: 'auto',
  },
};

/**
 * Page-width column shared by every band, so the edges line up down the page. In the /v3/ guided
 * build it sits beside the 3D board instead of under it.
 */
export default function Wrap({ sx, ...rest }: BoxProps) {
  const guided = useContext(BuildContext);
  return <Box {...rest} sx={[{ maxWidth: 1240, mx: 'auto', px: { xs: 2.5, md: 4 } }, guided ? beside : {}, ...(Array.isArray(sx) ? sx : [sx])]} />;
}
