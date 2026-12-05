import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import { keyframes } from '@mui/material/styles';
import { COLS, tileWall } from '../blocks';
import { CHAPTERS, EASE, prefersReducedMotion, useInView } from '../motion';

/** Turns the build transition on (the /v3/ preview). Off, Build renders its children untouched. */
export const BuildContext = createContext(false);

const ROWS = 4;
/** Time between one piece starting to fall and the next. */
const STAGGER = 55;
/** One piece's whole life: fall, lock, hold, then flip away. */
const LIFE = 1100;

const piece = keyframes`
  0% { opacity: 0; transform: translateY(-160px) rotateX(-75deg); }
  35% { opacity: 1; transform: none; }
  68% { opacity: 1; transform: none; }
  100% { opacity: 0; transform: translateY(14px) rotateX(88deg); }
`;

type Props = { children: ReactNode; seed?: number };

/**
 * Builds a part of the page the first time it is scrolled to: four-square pieces fall and lock into
 * a slab over it, then flip away to leave the real content. Decorative: the pieces are hidden from
 * screen readers, ignore the pointer and are removed once done. Reduced motion skips all of it.
 */
export default function Build(props: Props) {
  return useContext(BuildContext) ? <Assemble {...props} /> : <>{props.children}</>;
}

function Assemble({ children, seed = 7 }: Props) {
  const [ref, seen] = useInView<HTMLDivElement>();
  // Without IntersectionObserver or with reduced motion there is nothing to animate.
  const [animate] = useState(() => typeof IntersectionObserver !== 'undefined' && !prefersReducedMotion());
  const [done, setDone] = useState(false);
  const pieces = useMemo(() => tileWall(ROWS, seed), [seed]);
  const total = LIFE + pieces.length * STAGGER;

  useEffect(() => {
    if (!animate || !seen) return;
    const timer = window.setTimeout(() => setDone(true), total);
    return () => window.clearTimeout(timer);
  }, [animate, seen, total]);

  return (
    <Box ref={ref} sx={{ position: 'relative' }}>
      <Box
        sx={{
          opacity: !animate || seen ? 1 : 0,
          // The content appears while the slab covers it, so it is there when the pieces leave.
          transition: animate ? `opacity 400ms ${EASE} ${Math.round(total * 0.5)}ms` : 'none',
          '@media print': { opacity: 1 },
        }}
      >
        {children}
      </Box>
      {animate && seen && !done ? (
        <Box
          aria-hidden="true"
          data-testid="build-pieces"
          sx={{ position: 'absolute', left: 0, right: 0, top: 0, height: 'min(100%, 70vh)', zIndex: 5, pointerEvents: 'none', perspective: '900px', '@media print': { display: 'none' } }}
        >
          {pieces.map((p, i) =>
            p.cells.map(([x, y]) => (
              <Box
                key={`${x},${y}`}
                sx={{
                  position: 'absolute',
                  left: `${(x / COLS) * 100}%`,
                  bottom: `${(y / ROWS) * 100}%`,
                  width: `${100 / COLS}%`,
                  height: `${100 / ROWS}%`,
                  border: '1px solid rgba(0,0,0,0.35)',
                  bgcolor: CHAPTERS[(i + seed) % CHAPTERS.length].hue,
                  // A lit top-left and shaded bottom-right edge make each square read as a solid block.
                  boxShadow: 'inset 4px 4px 0 rgba(255,255,255,0.28), inset -4px -4px 0 rgba(0,0,0,0.32)',
                  opacity: 0,
                  animation: `${piece} ${LIFE}ms ${EASE} ${i * STAGGER}ms forwards`,
                }}
              />
            )),
          )}
        </Box>
      ) : null}
    </Box>
  );
}
