import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { alpha, useTheme } from '@mui/material/styles';
import type { Role, StoryAct } from '../client/siteApi';
import { EASE, prefersReducedMotion, useActiveStep } from '../motion';
import { hues } from '../design/tokens';
import { mono, dur, shape } from '../theme';
import { DOT_MONTHS, SECTORS, layout, type Span } from './Timeline';
import Wrap from './Wrap';

/** One color per act, so each era of the story has its own character. */
const ACT_HUES = [hues.orange, hues.teal, hues.magenta, hues.violet, hues.blue];
const LANE = 30;
const BAR = 22;
const AXIS = 26;
const PAD = 5; // months of breathing room either side of an act's years

type Props = { acts: StoryAct[]; roles: Role[] };

function roleMatches(act: StoryAct, role: Role): boolean {
  return act.match.some((m) => new RegExp(m).test(role.company));
}

/** The decorative chart the camera moves across. The steps beside it carry the story in text. */
function ArcStage({ act, actIndex, spans, lanes, from, total, still }: { act: StoryAct; actIndex: number; spans: Span[]; lanes: number; from: number; total: number; still?: boolean }) {
  const theme = useTheme();
  const dark = theme.palette.mode === 'dark';
  const viewport = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth || 720);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Frame this act's years: the world is stretched so they fill the viewport, then slid into place.
  const now = new Date();
  const a = Math.max(from, act.start * 12 - PAD);
  const b = Math.min(from + total, (act.end ?? now.getFullYear()) * 12 + 12 + PAD);
  const world = (width * total) / Math.max(12, b - a);
  const offset = ((a - from) / total) * world;
  const pxPerYear = (world / total) * 12;
  const hue = ACT_HUES[actIndex % ACT_HUES.length];
  const colorOf = (sector: Role['sector']) => {
    const s = SECTORS.find((x) => x.key === sector);
    return s ? (dark ? s.dark : s.light) : theme.palette.text.secondary;
  };
  const move = still ? 'none' : `transform ${dur.ambient} ${EASE}, width ${dur.ambient} ${EASE}`;
  const years = Array.from({ length: Math.ceil(total / 12) }, (_, i) => Math.floor(from / 12) + i);

  return (
    <Box aria-hidden="true" sx={{ position: 'relative', width: 1 }}>
      <Typography
        sx={{
          fontFamily: '"Space Grotesk", sans-serif',
          fontWeight: 700,
          fontSize: still ? { xs: 32, md: 'clamp(44px, 5vw, 72px)' } : 'clamp(44px, 7vw, 104px)',
          lineHeight: 1,
          letterSpacing: '-0.04em',
          color: 'text.primary',
          mb: still ? 1 : 1.5,
          whiteSpace: 'nowrap',
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          '&::before': { content: '""', width: 10, alignSelf: 'stretch', borderRadius: shape.sm, bgcolor: hue, transition: still ? 'none' : `background-color ${dur.slow} ${EASE}` },
        }}
      >
        {act.years.replace(' to ', '–').replace('today', 'now')}
      </Typography>
      <Box ref={viewport} sx={{ position: 'relative', overflow: 'hidden', height: lanes * LANE + AXIS, borderRadius: shape.lg, border: 1, borderColor: 'divider', bgcolor: alpha(hue, dark ? 0.06 : 0.04), transition: still ? 'none' : `background-color ${dur.slow} ${EASE}` }}>
        <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: world, transform: `translateX(${-offset}px)`, transition: move, '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }}>
          {years.map((y) => (
            <Box key={y} sx={{ position: 'absolute', top: 0, bottom: 0, left: `${((y * 12 - from) / total) * 100}%`, borderLeft: '1px dashed', borderColor: 'divider' }}>
              <Typography sx={{ position: 'absolute', bottom: 2, left: 4, fontFamily: mono, fontSize: 11, color: 'text.secondary', whiteSpace: 'nowrap' }}>
                {pxPerYear > 46 || y % 4 === 0 ? y : ''}
              </Typography>
            </Box>
          ))}
          {spans.map((s) => {
            const on = roleMatches(act, s.role);
            const months = s.end - s.start;
            const dot = months < DOT_MONTHS;
            const color = colorOf(s.role.sector);
            const px = (months / total) * world;
            const name = s.role.company.match(/\(([A-Z][A-Z0-9 ]{1,7})\)\s*$/)?.[1] ?? s.role.company.split(/,|\(/)[0].trim();
            return (
              <Box
                key={`${s.role.company}-${s.role.period}`}
                sx={{
                  position: 'absolute',
                  top: s.lane * LANE + (LANE - BAR) / 2,
                  left: `${((s.start - from) / total) * 100}%`,
                  width: dot ? BAR : `${(months / total) * 100}%`,
                  height: BAR,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.75,
                  pr: dot ? 0 : 1,
                  borderRadius: shape.sm,
                  overflow: 'hidden',
                  bgcolor: dot ? 'transparent' : alpha(color, dark ? 0.32 : 0.2),
                  border: dot ? 'none' : `1px solid ${alpha(color, 0.75)}`,
                  opacity: on ? 1 : 0.14,
                  transform: on ? 'scale(1)' : 'scale(0.92)',
                  transformOrigin: 'left center',
                  transition: still ? 'none' : `opacity ${dur.slow} ${EASE}, transform ${dur.slow} ${EASE}`,
                }}
              >
                {s.role.logo ? (
                  <Box component="img" src={s.role.logo} alt="" loading="lazy" sx={{ flex: '0 0 auto', width: BAR, height: BAR, borderRadius: shape.round, bgcolor: '#fff', objectFit: 'contain', p: '2px', boxSizing: 'border-box', border: `2px solid ${color}` }} />
                ) : (
                  <Box sx={{ flex: '0 0 auto', width: BAR, height: BAR, borderRadius: shape.round, bgcolor: color }} />
                )}
                {on && !dot && px > BAR + 20 + name.length * 6.5 ? (
                  <Typography component="span" sx={{ fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {name}
                  </Typography>
                ) : null}
              </Box>
            );
          })}
        </Box>
      </Box>
    </Box>
  );
}

function StepCard({ act, index, count }: { act: StoryAct; index: number; count: number }) {
  const hue = ACT_HUES[index % ACT_HUES.length];
  return (
    <Box sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderTop: `3px solid ${hue}`, borderRadius: shape.lg, p: { xs: 2.5, md: 3.5 }, maxWidth: { md: 460 } }}>
      <Typography sx={{ fontFamily: mono, fontSize: 12, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary', mb: 1 }}>
        Act {index + 1} of {count} · {act.years}
      </Typography>
      <Typography variant="h3" component="h3" sx={{ fontSize: { xs: 24, md: 32 }, mb: 1.25 }}>
        {act.title}
      </Typography>
      <Typography color="text.secondary" sx={{ textWrap: 'pretty', fontSize: { xs: 16, md: '1.0625rem' } }}>{act.body}</Typography>
    </Box>
  );
}

/**
 * Chapter 04, the career told as a story: the timeline stays pinned while five acts scroll past, and
 * with each act the camera zooms to its years and lights up the roles from that era. With reduced
 * motion nothing is pinned; each act is shown with its own still frame of the chart.
 */
export default function CareerArc({ acts, roles }: Props) {
  const { spans, lanes } = useMemo(() => layout(roles), [roles]);
  const { active, stepRef } = useActiveStep(acts.length);
  // Pinning needs room for the chart and a card side by side. On phones (and with reduced motion)
  // each act gets its own still chart instead, so long copy never covers the chart.
  const [still, setStill] = useState(false);
  useEffect(() => {
    const narrow = window.matchMedia?.('(max-width: 899.95px)');
    const update = () => setStill(prefersReducedMotion() || Boolean(narrow?.matches));
    update();
    narrow?.addEventListener?.('change', update);
    return () => narrow?.removeEventListener?.('change', update);
  }, []);
  if (!acts.length || !spans.length) return null;
  const from = Math.floor(Math.min(...spans.map((s) => s.start)) / 12) * 12;
  const total = Math.ceil(Math.max(...spans.map((s) => s.end)) / 12) * 12 - from;
  const stage = { spans, lanes, from, total };

  const header = (
    <Wrap sx={{ pt: { xs: 8, md: 12 }, pb: { xs: 2, md: 4 } }}>
      <Typography sx={{ fontFamily: mono, fontSize: 13, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'primary.main', mb: 1.25, display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box component="span" aria-hidden="true" sx={{ width: 24, height: '1.5px', bgcolor: 'primary.main' }} />
        Chapter 04
      </Typography>
      <Typography variant="h2" component="h2" id="story-h">
        The story so far
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 1.5, maxWidth: '60ch' }}>
        {acts.length} acts, from fixing computers to leading UI teams and building with AI. Scroll and the timeline follows along.
      </Typography>
    </Wrap>
  );

  if (still) {
    return (
      <Box component="section" id="story" aria-labelledby="story-h" sx={{ borderTop: 1, borderColor: 'divider', scrollMarginTop: '60px' }}>
        {header}
        <Wrap component="ol" aria-label="Career acts" sx={{ listStyle: 'none', m: '0 auto', pb: { xs: 6, md: 10 }, display: 'grid', gap: { xs: 5, md: 8 } }}>
          {acts.map((act, i) => (
            <Box component="li" key={act.title} sx={{ display: 'grid', gap: { xs: 2, md: 3 }, gridTemplateColumns: { md: 'minmax(0, 5fr) minmax(0, 7fr)' }, alignItems: 'center' }}>
              <Box sx={{ order: { xs: 1, md: 2 }, minWidth: 0 }}>
                <ArcStage act={act} actIndex={i} {...stage} still />
              </Box>
              <Box sx={{ order: { xs: 2, md: 1 }, minWidth: 0 }}>
                <StepCard act={act} index={i} count={acts.length} />
              </Box>
            </Box>
          ))}
        </Wrap>
      </Box>
    );
  }

  return (
    <Box component="section" id="story" aria-labelledby="story-h" sx={{ borderTop: 1, borderColor: 'divider', scrollMarginTop: '60px' }}>
      {header}
      <Box sx={{ position: 'relative' }}>
        {/* The pinned stage: top of the screen on phones, the right-hand side on wider screens. */}
        <Box sx={{ position: 'sticky', top: 60, height: 'calc(100svh - 60px)', display: 'flex', alignItems: { xs: 'flex-start', md: 'center' }, pt: { xs: 2, md: 0 }, pointerEvents: 'none' }}>
          <Wrap sx={{ width: 1 }}>
            <Box sx={{ ml: { md: '40%' } }}>
              <ArcStage act={acts[active]} actIndex={active} {...stage} />
            </Box>
          </Wrap>
        </Box>
        {/* The steps scroll over it; each one becomes active as it crosses the middle of the screen. */}
        <Box component="ol" aria-label="Career acts" sx={{ listStyle: 'none', m: 0, p: 0, mt: 'calc(-100svh + 60px)', position: 'relative' }}>
          {acts.map((act, i) => (
            <Box
              component="li"
              key={act.title}
              ref={stepRef(i)}
              sx={{ minHeight: { xs: '75svh', md: '90svh' }, display: 'flex', alignItems: { xs: 'flex-end', md: 'center' }, pb: { xs: 6, md: 0 } }}
            >
              <Wrap sx={{ width: 1 }}>
                <Box sx={{ width: { md: '36%' }, transform: i === active ? 'none' : 'scale(0.96)', filter: i === active ? 'none' : 'saturate(0.4)', transformOrigin: 'left center', transition: `transform ${dur.slow} ${EASE}, filter ${dur.base} ${EASE}` }}>
                  <StepCard act={act} index={i} count={acts.length} />
                </Box>
              </Wrap>
            </Box>
          ))}
        </Box>
        <Box sx={{ height: '20svh' }} />
      </Box>
    </Box>
  );
}
