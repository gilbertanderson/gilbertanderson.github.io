import { Fragment, createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import { keyframes, type Theme } from '@mui/material/styles';
import { COLS, tileWall } from '../blocks';
import { EASE, prefersReducedMotion, useInView } from '../motion';
import { INV } from './Contact';

/** Turns the build transition on (the home page does). Off, Build renders its children untouched. */
export const BuildContext = createContext(false);

const ROWS = 4;
/** Time between one piece starting to fall and the next. */
const STAGGER = 40;
/** How long a piece takes to fall into its slot. */
const FALL = 260;
/** How long a locked piece takes to turn into the part of the page under it. */
const SETTLE = 240;

const drop = keyframes`
  from { opacity: 0; transform: translateY(-180px) rotateX(-70deg); }
  35% { opacity: 1; }
  to { opacity: 1; transform: none; }
`;
const clear = keyframes`from { opacity: 1; } to { opacity: 0; }`;

type Props = { children: ReactNode; seed?: number; band?: boolean };

/** The colour of the area being built: the page, or the dark contact band. */
const fill = (band: boolean, theme: Theme) => ({
  backgroundColor: band ? INV.bg : (theme.vars ?? theme).palette.background.default,
  ...(band ? theme.applyStyles('dark', { backgroundColor: INV.bgDark }) : {}),
});

/**
 * Builds a part of the page like a puzzle, the first time it is scrolled to. The area starts blank;
 * four-square pieces in its own colour fall into their slots, and each one turns into the piece of
 * the page that belongs there. Decorative: the pieces are hidden from screen readers, ignore the
 * pointer and are removed once done. Reduced motion skips all of it.
 */
export default function Build(props: Props) {
  return useContext(BuildContext) ? <Assemble {...props} /> : <>{props.children}</>;
}

function Assemble({ children, seed = 7, band = false }: Props) {
  const [ref, seen] = useInView<HTMLDivElement>();
  // Without IntersectionObserver or with reduced motion there is nothing to animate.
  // Phones skip it too: the pieces covered text while a thumb was already moving down the page.
  const [animate] = useState(() => typeof IntersectionObserver !== 'undefined' && !prefersReducedMotion() && window.innerWidth >= 600);
  const [done, setDone] = useState(false);
  const pieces = useMemo(() => tileWall(ROWS, seed), [seed]);
  const total = (pieces.length - 1) * STAGGER + FALL + SETTLE;

  useEffect(() => {
    if (!animate || !seen) return;
    const timer = window.setTimeout(() => setDone(true), total);
    return () => window.clearTimeout(timer);
  }, [animate, seen, total]);

  return (
    <Box ref={ref} sx={{ position: 'relative' }}>
      {/* Visible as soon as the blank slots are over it. */}
      <Box sx={{ opacity: !animate || seen ? 1 : 0, '@media print': { opacity: 1 } }}>{children}</Box>
      {animate && seen && !done ? (
        <Box
          aria-hidden="true"
          data-testid="build-pieces"
          sx={{ position: 'absolute', left: 0, right: 0, top: 0, height: 'min(100%, 70vh)', zIndex: 5, pointerEvents: 'none', perspective: '900px', '@media print': { display: 'none' } }}
        >
          {pieces.map((p, i) => {
            const mine = new Set(p.cells.map(([x, y]) => `${x},${y}`));
            const lands = i * STAGGER + FALL;
            return p.cells.map(([x, y]) => {
              // Edges are drawn only around the outside, so four squares read as one piece.
              const edge = (dx: number, dy: number) => !mine.has(`${x + dx},${y + dy}`);
              const place = {
                position: 'absolute',
                left: `${(x / COLS) * 100}%`,
                bottom: `${(y / ROWS) * 100}%`,
                // A pixel over, so no hairline of the page shows between neighbouring slots.
                width: `calc(${100 / COLS}% + 1px)`,
                height: `calc(${100 / ROWS}% + 1px)`,
              } as const;
              return (
                <Fragment key={`${x},${y}`}>
                  {/* The blank slot: it hides this part of the page until the piece has landed. */}
                  <Box sx={(theme) => ({ ...place, ...fill(band, theme), animation: `${clear} ${SETTLE}ms ${EASE} ${lands}ms forwards` })} />
                  <Box sx={{ ...place, zIndex: 1, opacity: 0, animation: `${drop} ${FALL}ms ${EASE} ${i * STAGGER}ms forwards` }}>
                    <Box
                      data-testid="build-piece"
                      sx={(theme) => ({
                        width: 1,
                        height: 1,
                        ...fill(band, theme),
                        borderStyle: 'solid',
                        borderColor: band ? 'rgba(255,255,255,0.35)' : 'text.disabled',
                        borderWidth: `${edge(0, 1) ? 1 : 0}px ${edge(1, 0) ? 1 : 0}px ${edge(0, -1) ? 1 : 0}px ${edge(-1, 0) ? 1 : 0}px`,
                        animation: `${clear} ${SETTLE}ms ${EASE} ${lands}ms forwards`,
                      })}
                    />
                  </Box>
                </Fragment>
              );
            });
          })}
        </Box>
      ) : null}
    </Box>
  );
}
