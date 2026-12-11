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

function RoleList({ roles, continued, offset = 0 }: { roles: Role[]; continued?: boolean; offset?: number }) {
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
                {row.highlights.length ? (
                <Box component="ul" sx={{ m: 0, mt: 0.75, pl: 2.5, color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                  {row.highlights.map((h) => <li key={h}>{h}</li>)}
                </Box>
                ) : null}
              </Stack>
            ))}
          </Stack>
        </Box>
      ))}
    </Box>
  );
}

type Props = { roles: Role[]; stats?: Stat[]; tracks?: SkillTrack[]; resume?: string | null; resumePdf?: string | null };

export default function Experience({ roles, tracks = [], resume, resumePdf }: Props) {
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
    if (index < RECENT || showAll) return goToRole(index);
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
      n="Chapter 04 · Every role"
      action={
        resume || resumePdf ? <ResumeMenu pdf={resumePdf} docx={resume} label="Full resume" fontSize={15} /> : undefined
      }
    >
      {tracks.length ? <SkillPicker roles={roles} tracks={tracks} selected={skill} onChange={setSkill} /> : null}
      <Timeline roles={roles} onSelect={select} highlight={highlight} />
      <RoleList roles={roles.slice(0, RECENT)} />
      {roles.length > RECENT ? (
        <>
          <Collapse in={showAll} timeout="auto" onEntered={entered}>
            <RoleList roles={roles.slice(RECENT)} continued offset={RECENT} />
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
    </Section>
  );
}
