import { useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Collapse from '@mui/material/Collapse';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { Role, SkillTrack, Stat } from '../client/siteApi';
import { prefersReducedMotion } from '../motion';
import { mono, shape } from '../theme';
import ResumeMenu from './ResumeMenu';
import Section from './Section';
import SkillPicker, { matchRoles } from './SkillPicker';
import Timeline from './Timeline';

type Row = { title: string; meta: string; highlights: string[] };

/** One row per position; a flat role becomes a single position with no meta line. */
function rowsFor(role: Role): Row[] {
  if (role.positions?.length) {
    return role.positions.map((p) => ({
      title: p.title,
      meta: [p.period, p.note].filter(Boolean).join(' · '),
      highlights: p.highlights ?? [],
    }));
  }
  return [{ title: role.title ?? '', meta: '', highlights: role.highlights ?? [] }];
}

/** Company logo on a light tile, or a letter monogram when there is no logo. */
function Logo({ role }: { role: Role }) {
  return (
    <Box
      aria-hidden="true"
      sx={{ flex: '0 0 auto', width: 44, height: 44, borderRadius: shape.sm, border: 1, borderColor: 'divider', bgcolor: role.logo ? '#FFFFFF' : 'action.hover', display: 'grid', placeItems: 'center', overflow: 'hidden' }}
    >
      {role.logo ? (
        <Box component="img" src={role.logo} alt="" loading="lazy" sx={{ width: 1, height: 1, objectFit: 'contain', p: '5px', boxSizing: 'border-box' }} />
      ) : (
        <Typography sx={{ fontFamily: mono, fontWeight: 500, fontSize: 16, color: 'text.secondary' }}>{role.company.charAt(0)}</Typography>
      )}
    </Box>
  );
}

const RECENT = 6;
/** The recruiter view opens on fewer roles: the current ones and the latest before them. */
const RECENT_RECRUITER = 4;
/** In the recruiter view, roles that ended before this year fold into one short "Earlier career" list. */
export const EARLIER_BEFORE = 2017;
/** In the recruiter view, each position shows this many highlights until the reader asks for the rest. */
export const HIGHLIGHTS_SHOWN = 3;

const PRESENT = 9999;

/** First and last year of a period like "Oct 2016 – Jan 2018"; "Present" ends in the far future. */
export function periodYears(period: string): [number, number] {
  const found = period.match(/\d{4}/g)?.map(Number) ?? [];
  const start = found[0] ?? 0;
  const end = /present/i.test(period) ? PRESENT : found[found.length - 1] ?? start;
  return [start, end];
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Start and end of a period as year + month/12, so "Jan 2025" sorts before "Jul 2025". */
function periodSpan(period: string): [number, number] {
  const dates = [...period.matchAll(/([A-Za-z]{3})\w*\s+(\d{4})/g)].map((m) => Number(m[2]) + Math.max(0, MONTHS.indexOf(m[1].toLowerCase())) / 12);
  const [start] = periodYears(period);
  const first = dates[0] ?? start;
  const last = /present/i.test(period) ? PRESENT : dates[dates.length - 1] ?? first;
  return [first, last];
}

/** Newest first: current roles by start date, then the rest by when they ended. */
export function sortRoles(roles: Role[]): Role[] {
  return [...roles].sort((a, b) => {
    const [as, ae] = periodSpan(a.period);
    const [bs, be] = periodSpan(b.period);
    return be - ae || bs - as;
  });
}

/** Splits roles into the main list and the earlier ones that ended before `before`. */
export function splitEarlier(roles: Role[], before = EARLIER_BEFORE): { main: Role[]; earlier: Role[] } {
  const main: Role[] = [];
  const earlier: Role[] = [];
  for (const r of roles) (periodYears(r.period)[1] < before ? earlier : main).push(r);
  return { main, earlier };
}

function Highlights({ items, cap }: { items: string[]; cap?: number }) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  const capped = cap !== undefined && items.length > cap && !open;
  const shown = capped ? items.slice(0, cap) : items;
  return (
    <>
      <Box component="ul" sx={{ m: 0, mt: 0.75, pl: 2.5, color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.75 }}>
        {shown.map((h) => <li key={h}>{h}</li>)}
      </Box>
      {cap !== undefined && items.length > cap ? (
        <Button
          size="small"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          sx={{ alignSelf: 'flex-start', minHeight: 44, px: 1, color: 'primary.main', textTransform: 'none', fontSize: 14 }}
        >
          {open ? 'Show fewer' : `Show all ${items.length}`}
        </Button>
      ) : null}
    </>
  );
}

function RoleList({ roles, continued, offset = 0, cap }: { roles: Role[]; continued?: boolean; offset?: number; cap?: number }) {
  return (
    <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none' }}>
      {roles.map((role, i) => (
        <Box
          component="li"
          id={`role-${offset + i}`}
          tabIndex={-1}
          key={`${role.company}-${role.period}`}
          sx={{ display: 'flex', flexWrap: 'wrap', gap: '12px 40px', py: 4, scrollMarginTop: '88px', outline: 'none', borderTop: 1, borderColor: 'divider', ...(continued ? {} : { '&:first-of-type': { pt: 0, borderTop: 0 } }) }}
        >
          <Typography sx={{ flex: '0 0 170px', fontFamily: mono, fontSize: 13, color: 'text.secondary', lineHeight: 1.6 }}>{role.period}</Typography>
          <Stack spacing={2.75} sx={{ flex: '1 1 340px', minWidth: 0 }}>
            <Stack direction="row" spacing={1.75} alignItems="center">
              <Logo role={role} />
              <Typography variant="h3" component="h3">{role.company}</Typography>
            </Stack>
            {rowsFor(role).map((row) => (
              <Stack key={row.title} spacing={0.75}>
                <Typography variant="h4" component="h4" sx={{ fontFamily: 'inherit', fontSize: 17, fontWeight: 600, letterSpacing: 0, lineHeight: 1.4 }}>
                  {row.title}
                </Typography>
                {row.meta ? <Typography sx={{ fontFamily: mono, fontSize: 12, color: 'text.secondary' }}>{row.meta}</Typography> : null}
                <Highlights items={row.highlights} cap={cap} />
              </Stack>
            ))}
          </Stack>
        </Box>
      ))}
    </Box>
  );
}

/** The roles that ended before EARLIER_BEFORE, one line each: company, title and dates. */
function EarlierCareer({ roles }: { roles: Role[] }) {
  if (!roles.length) return null;
  const years = roles.flatMap((r) => periodYears(r.period));
  return (
    <Box component="section" aria-labelledby="earlier-h" sx={{ mt: 6, pt: 4, borderTop: 1, borderColor: 'divider' }}>
      <Typography id="earlier-h" variant="h3" component="h3" sx={{ mb: 0.5 }}>Earlier career</Typography>
      <Typography sx={{ mb: 2.5, fontFamily: mono, fontSize: 13, color: 'text.secondary' }}>
        IT, QA and support roles, {Math.min(...years)} to {Math.max(...years)}
      </Typography>
      <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1.25 }}>
        {roles.map((r) => (
          <Box component="li" key={`${r.company}-${r.period}`} sx={{ display: 'flex', flexWrap: 'wrap', gap: '2px 16px', color: 'text.secondary' }}>
            <Box component="span" sx={{ flex: '0 0 170px', fontFamily: mono, fontSize: 13, lineHeight: 1.7 }}>{r.period}</Box>
            <Box component="span" sx={{ flex: '1 1 300px' }}>
              <Box component="strong" sx={{ color: 'text.primary', fontWeight: 600 }}>{r.title ?? r.positions?.map((p) => p.title).join(', ')}</Box>
              {', '}{r.company}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

type Props = {
  roles: Role[];
  stats?: Stat[];
  tracks?: SkillTrack[];
  resume?: string | null;
  resumePdf?: string | null;
  /** The recruiter view: newest first, earlier roles folded into one list, and fewer highlights per role until asked. */
  recruiter?: boolean;
};

export default function Experience({ roles: allRoles, tracks = [], resume, resumePdf, recruiter = false }: Props) {
  const { main: roles, earlier } = recruiter ? splitEarlier(sortRoles(allRoles)) : { main: allRoles, earlier: [] as Role[] };
  const cap = recruiter ? HIGHLIGHTS_SHOWN : undefined;
  const recent = recruiter ? RECENT_RECRUITER : RECENT;
  const [showAll, setShowAll] = useState(false);
  const [skill, setSkill] = useState<string | null>(null);
  const track = tracks.find((t) => t.name === skill);
  const highlight = track ? matchRoles(roles, track) : null;
  const pending = useRef<number | null>(null);
  const goToRole = (index: number) => {
    const el = document.getElementById(`role-${index}`);
    el?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    el?.focus({ preventScroll: true });
  };
  // Open the older roles if needed, then scroll to the role picked on the timeline.
  const select = (index: number) => {
    if (index < recent || showAll) return goToRole(index);
    pending.current = index;
    setShowAll(true);
  };
  const entered = () => {
    if (pending.current !== null) goToRole(pending.current);
    pending.current = null;
  };
  return (
    <Section
      id="experience"
      title="Experience"
      n="Chapter 05 · Every role"
      action={
        resume || resumePdf ? <ResumeMenu pdf={resumePdf} docx={resume} label="Full resume" fontSize={15} /> : undefined
      }
    >
      {tracks.length ? <SkillPicker roles={roles} tracks={tracks} selected={skill} onChange={setSkill} /> : null}
      <Timeline roles={roles} onSelect={select} highlight={highlight} />
      <RoleList roles={roles.slice(0, recent)} cap={cap} />
      {roles.length > recent ? (
        <>
          <Collapse in={showAll} timeout="auto" onEntered={entered}>
            <RoleList roles={roles.slice(recent)} continued offset={recent} cap={cap} />
          </Collapse>
          <Button
            onClick={() => setShowAll((v) => !v)}
            aria-expanded={showAll}
            sx={{ mt: 2, minHeight: 44, px: 2.5, border: '1px solid', borderColor: 'divider', borderRadius: shape.sm, color: 'text.primary' }}
          >
            {showAll ? 'Show less' : 'Show more'}
          </Button>
        </>
      ) : null}
      <EarlierCareer roles={earlier} />
    </Section>
  );
}
