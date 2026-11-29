import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import type { Role, SkillTrack } from '../client/siteApi';
import { mono } from '../theme';
import { layout } from './Timeline';

/** All the text a role shows: titles, notes and highlights. */
function roleText(role: Role): string {
  const parts = [role.title ?? '', ...(role.highlights ?? [])];
  for (const p of role.positions ?? []) parts.push(p.title, p.note ?? '', ...(p.highlights ?? []));
  return parts.join(' ');
}

/** Indexes of the roles whose text matches any of the track's patterns. */
export function matchRoles(roles: Role[], track: SkillTrack): Set<number> {
  const patterns = track.match.map((m) => new RegExp(m));
  const hits = new Set<number>();
  roles.forEach((role, i) => {
    const text = roleText(role);
    if (patterns.some((p) => p.test(text))) hits.add(i);
  });
  return hits;
}

type Props = { roles: Role[]; tracks: SkillTrack[]; selected: string | null; onChange: (name: string | null) => void };

/** Chips that highlight, on the timeline, the roles where a skill shows up. */
export default function SkillPicker({ roles, tracks, selected, onChange }: Props) {
  const track = tracks.find((t) => t.name === selected) ?? null;
  let summary = 'Pick a skill to highlight the roles where I used it.';
  if (track) {
    const hits = matchRoles(roles, track);
    const spans = layout(roles).spans.filter((s) => hits.has(s.index));
    const from = Math.min(...spans.map((s) => Math.floor(s.start / 12)));
    const now = new Date().getFullYear();
    const to = Math.max(...spans.map((s) => Math.floor((s.end - 1) / 12)));
    const range = spans.length ? ` from ${from} to ${to >= now ? 'today' : to}` : '';
    summary = `${track.name} shows up in ${hits.size} ${hits.size === 1 ? 'role' : 'roles'}${range}.`;
  }
  return (
    <Box sx={{ mb: 2 }}>
      <Box role="group" aria-label="Highlight a skill on the timeline" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {tracks.map((t) => {
          const on = t.name === selected;
          return (
            <Chip
              key={t.name}
              label={t.name}
              size="small"
              clickable
              aria-pressed={on}
              color={on ? 'primary' : 'default'}
              variant={on ? 'filled' : 'outlined'}
              onClick={() => onChange(on ? null : t.name)}
            />
          );
        })}
      </Box>
      <Typography role="status" sx={{ fontFamily: mono, fontSize: 13, color: 'text.secondary', mt: 1.5 }}>
        {summary}
      </Typography>
    </Box>
  );
}
