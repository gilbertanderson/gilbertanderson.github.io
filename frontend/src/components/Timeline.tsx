import { useEffect, useRef } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { alpha, useTheme } from '@mui/material/styles';
import type { Role } from '../client/siteApi';
import { mono, dur, shape } from '../theme';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Roles shorter than this many months are drawn as a logo dot instead of a bar. */
export const DOT_MONTHS = 8;
/** Room a dot needs on its row, in months, so neighbors never touch it. */
const DOT_ROOM = 6;

type Sector = NonNullable<Role['sector']>;

/** Three validated categorical hues (light / dark steps), one per sector, in a fixed order. */
export const SECTORS: Array<{ key: Sector; label: string; light: string; dark: string }> = [
  { key: 'defense', label: 'Defense & military', light: '#2a78d6', dark: '#3987e5' },
  { key: 'intelligence', label: 'Intelligence & federal agencies', light: '#eb6834', dark: '#d95926' },
  { key: 'commercial', label: 'Commercial & other', light: '#1baf7a', dark: '#199e70' },
];

/** Months since year 0 for "Jul 2023"; "Present" means the current month. */
function toMonth(text: string, now: Date): number | null {
  const t = text.trim().toLowerCase();
  if (t === 'present') return now.getFullYear() * 12 + now.getMonth();
  const m = /^([a-z]{3})[a-z]*\.?\s+(\d{4})$/.exec(t);
  if (!m) return null;
  const month = MONTHS.indexOf(m[1]);
  return month < 0 ? null : Number(m[2]) * 12 + month;
}

export type Span = { index: number; role: Role; start: number; end: number; lane: number };

/** Parse each role's period and pack overlapping roles into as few rows as possible. */
export function layout(roles: Role[], now = new Date()): { spans: Span[]; lanes: number } {
  const parsed = roles
    .map((role, index) => {
      const [a, b] = role.period.split(/\s+[–-]\s+/);
      const start = a ? toMonth(a, now) : null;
      const end = b ? toMonth(b, now) : start;
      return start === null || end === null ? null : { index, role, start, end: end + 1, lane: 0 };
    })
    .filter((s): s is Span => s !== null)
    .sort((x, y) => x.start - y.start || y.end - x.end);
  const rows: Array<Array<[number, number]>> = [];
  for (const s of parsed) {
    const room: [number, number] = [s.start, Math.max(s.end, s.start + (s.end - s.start < DOT_MONTHS ? DOT_ROOM : 0))];
    let lane = rows.findIndex((row) => row.every(([a, b]) => room[1] <= a || room[0] >= b));
    if (lane < 0) lane = rows.push([]) - 1;
    rows[lane].push(room);
    s.lane = lane;
  }
  return { spans: parsed.sort((x, y) => x.start - y.start), lanes: rows.length };
}

/** "Defense Information Systems Agency (DISA)" -> "DISA"; otherwise the name before any comma or parenthesis. */
function shortName(company: string): string {
  const acronym = /\(([A-Z][A-Z0-9 ]{1,7})\)\s*$/.exec(company)?.[1];
  return acronym ?? company.split(/,|\(/)[0].trim();
}

function titleOf(role: Role): string {
  return role.positions?.length ? role.positions.map((p) => p.title).join(' · ') : role.title ?? '';
}

const LANE = 32;
// 24px is the smallest target WCAG 2.2 allows (2.5.8).
const BAR = 24;
const AXIS = 24;
const MIN_WIDTH = 920;

function Logo({ src, size, ring }: { src: string; size: number; ring: string }) {
  return (
    <Box
      component="img"
      src={src}
      alt=""
      loading="lazy"
      sx={{ flex: '0 0 auto', width: size, height: size, borderRadius: shape.round, bgcolor: '#FFFFFF', objectFit: 'contain', p: '2px', boxSizing: 'border-box', border: `2px solid ${ring}` }}
    />
  );
}

type Props = { roles: Role[]; onSelect: (index: number) => void; highlight?: Set<number> | null };

/** A swimlane chart of every role, colored by sector: soft bars for longer roles, logo dots for short ones. */
export default function Timeline({ roles, onSelect, highlight }: Props) {
  const theme = useTheme();
  const dark = theme.palette.mode === 'dark';
  const { spans, lanes } = layout(roles);
  const scroller = useRef<HTMLDivElement>(null);
  // On narrow screens start at the most recent years; earlier ones are a swipe away.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);
  if (!spans.length) return null;
  const colorOf = (sector: Role['sector']) => {
    const s = SECTORS.find((x) => x.key === sector);
    return s ? (dark ? s.dark : s.light) : theme.palette.text.secondary;
  };
  const used = SECTORS.filter((s) => spans.some((x) => x.role.sector === s.key));
  const min = Math.min(...spans.map((s) => s.start));
  const max = Math.max(...spans.map((s) => s.end));
  const first = Math.floor(min / 12);
  const last = Math.ceil(max / 12);
  const from = first * 12;
  const total = last * 12 - from;
  const pct = (m: number) => `${((m - from) / total) * 100}%`;
  const years = Array.from({ length: last - first }, (_, i) => first + i);

  return (
    <Box component="figure" sx={{ m: 0, mb: 6 }}>
      <Typography component="figcaption" sx={{ fontFamily: mono, fontSize: 13, color: 'text.secondary', mb: 1.5 }}>
        Career timeline, {first} to today. Short roles show as logos; select any role to jump to it.
        <Box component="span" sx={{ display: { md: 'none' } }}> Swipe for earlier years.</Box>
      </Typography>
      {used.length > 1 ? (
        <Box component="ul" aria-label="Legend" sx={{ m: 0, mb: 2, p: 0, listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: '6px 20px' }}>
          {used.map((s) => (
            <Box component="li" key={s.key} sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: 13, color: 'text.secondary' }}>
              <Box aria-hidden="true" sx={{ width: 12, height: 12, borderRadius: shape.round, bgcolor: dark ? s.dark : s.light }} />
              {s.label}
            </Box>
          ))}
        </Box>
      ) : null}
      <Box ref={scroller} sx={{ overflowX: 'auto', pb: 1 }}>
        <Box sx={{ position: 'relative', minWidth: MIN_WIDTH, height: lanes * LANE + AXIS }}>
          {years.map((y) => (
            <Box key={y} aria-hidden="true" sx={{ position: 'absolute', top: 0, bottom: 0, left: pct(y * 12), borderLeft: '1px dashed', borderColor: 'divider' }}>
              <Typography sx={{ position: 'absolute', bottom: 0, left: 4, fontFamily: mono, fontSize: 11, color: 'text.secondary', whiteSpace: 'nowrap' }}>
                {y % 2 === 0 || y === first ? y : `’${String(y).slice(2)}`}
              </Typography>
            </Box>
          ))}
          <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
            {spans.map((s) => {
              const months = s.end - s.start;
              const dot = months < DOT_MONTHS;
              const dimmed = highlight ? !highlight.has(s.index) : false;
              const color = colorOf(s.role.sector);
              const sectorLabel = SECTORS.find((x) => x.key === s.role.sector)?.label;
              const name = shortName(s.role.company);
              // Show the name only when the bar is wide enough to hold it at the chart's narrowest width.
              const showName = !dot && (months / total) * MIN_WIDTH >= BAR + 16 + name.length * 7;
              return (
                <Box
                  component="li"
                  key={`${s.role.company}-${s.role.period}`}
                  sx={{
                    position: 'absolute',
                    top: s.lane * LANE + (LANE - BAR) / 2,
                    left: pct(s.start),
                    width: dot ? BAR : pct(from + months),
                    height: BAR,
                    opacity: dimmed ? 0.18 : 1,
                    transition: `opacity ${dur.fast}`,
                  }}
                >
                  <Tooltip
                    arrow
                    title={
                      <>
                        <strong>{s.role.company}</strong>
                        <br />
                        {titleOf(s.role)}
                        <br />
                        {s.role.period}
                        {sectorLabel ? (
                          <>
                            <br />
                            {sectorLabel}
                          </>
                        ) : null}
                      </>
                    }
                  >
                    <ButtonBase
                      aria-label={`${showName ? `${name}: ` : ''}${s.role.company}, ${titleOf(s.role)}, ${s.role.period}${sectorLabel ? `, ${sectorLabel}` : ''}`}
                      onClick={() => onSelect(s.index)}
                      sx={{
                        width: 1,
                        height: 1,
                        justifyContent: 'flex-start',
                        gap: 0.75,
                        pr: dot ? 0 : 1,
                        borderRadius: shape.sm,
                        overflow: 'hidden',
                        bgcolor: dot ? 'transparent' : alpha(color, dark ? 0.28 : 0.18),
                        border: dot ? 'none' : `1px solid ${alpha(color, 0.7)}`,
                        color: 'text.primary',
                        transition: `box-shadow ${dur.fast}, background-color ${dur.fast}`,
                        '&:hover, &.Mui-focusVisible': { bgcolor: dot ? 'transparent' : alpha(color, dark ? 0.42 : 0.3), boxShadow: `0 0 0 2px ${color}` },
                      }}
                    >
                      {s.role.logo ? (
                        <Logo src={s.role.logo} size={BAR} ring={color} />
                      ) : dot ? (
                        <Box sx={{ width: BAR, height: BAR, borderRadius: shape.round, bgcolor: color }} />
                      ) : null}
                      {showName ? (
                        <Typography component="span" sx={{ fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {name}
                        </Typography>
                      ) : null}
                    </ButtonBase>
                  </Tooltip>
                </Box>
              );
            })}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
