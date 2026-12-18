import { useId, useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import type { Project } from '../client/siteApi';
import { mono, shape, dur } from '../theme';
import { EASE } from '../motion';
import ChoiceMenu, { ChoicePopup, type Choice } from './ChoiceMenu';
import Reveal from './Reveal';
import Section from './Section';
import TextLink from './TextLink';

type Numbered = { project: Project; n: string };
type Layout = 'grid' | 'list';

/** Where a click on the picture goes: the first "Try it" demo, or the project link if there's no demo. */
export const demoChoices = (project: Project): Choice[] =>
  (project.demos ?? []).map((d) => ({ label: d.label, hint: d.hint ?? undefined, href: d.url, external: true }));

export function thumbHref(project: Project): string | undefined {
  return project.demos?.[0]?.url ?? project.url ?? undefined;
}

const OWN_SITE = 'https://gilbertanderson.com/';

/** The project's own case study: its /work/ page, or an older case study hosted with the app itself. */
export function caseStudyHref(project: Project): string | undefined {
  if (project.case_study && project.slug) return `/work/${project.slug}/`;
  if (project.article_url?.startsWith(OWN_SITE) && /case-study/.test(project.article_url)) return project.article_url;
  return undefined;
}

/** A JPEG's WebP twin (made alongside it in public/projects), optionally a smaller size. */
const webp = (src: string, size = '') => src.replace(/\.jpe?g$/, `${size}.webp`);

function Thumb({ project }: { project: Project }) {
  const popupId = useId();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const frame = { aspectRatio: '16 / 10', bgcolor: 'action.hover', borderRadius: shape.lg, overflow: 'hidden' } as const;
  const picture = project.image ? (
    <Box sx={frame}>
      <picture>
        {/\.jpe?g$/.test(project.image) ? (
          <source type="image/webp" srcSet={`${webp(project.image, '-800')} 800w, ${webp(project.image)} 1600w`} sizes="(min-width: 900px) 560px, 100vw" />
        ) : null}
        <Box component="img" src={project.image} alt="" loading="lazy" decoding="async" width={1600} height={1000} sx={{ width: 1, height: 1, objectFit: 'cover', display: 'block', transition: `transform ${dur.slow} ${EASE}`, '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }} />
      </picture>
    </Box>
  ) : (
    <Box sx={{ ...frame, display: 'grid', placeItems: 'center', p: 2, fontWeight: 700, bgcolor: 'primary.main', color: 'primary.contrastText' }}>
      {project.title}
    </Box>
  );
  const href = thumbHref(project);
  const choices = demoChoices(project);
  // With several builds to pick from, the picture opens the same menu as "Try it".
  if (choices.length > 1) {
    return (
      <>
        <Box
          component="button"
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={(e: React.MouseEvent<HTMLElement>) => setAnchor(e.currentTarget)}
          sx={{ display: 'block', width: 1, p: 0, border: 0, bgcolor: 'transparent', cursor: 'pointer', borderRadius: shape.lg, '&:hover img': { transform: 'scale(1.06)' } }}
        >
          {picture}
        </Box>
        <ChoicePopup id={popupId} anchor={anchor} onClose={() => setAnchor(null)} choices={choices} />
      </>
    );
  }
  if (!href) return <Box aria-hidden="true">{picture}</Box>;
  // A mouse shortcut to the same place as "Try it". Keyboard and screen reader users get the labeled links below, so this one stays out of the tab order.
  return (
    <Box
      component="a"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      tabIndex={-1}
      aria-hidden="true"
      sx={{ display: 'block', borderRadius: shape.lg, '&:hover img': { transform: 'scale(1.06)' } }}
    >
      {picture}
    </Box>
  );
}

function Group({ label, items, layout }: { label: string; items: Numbered[]; layout: Layout }) {
  if (!items.length) return null;
  const list = layout === 'list';
  return (
    <Box sx={{ '& + &': { mt: 8 } }}>
      <Typography
        variant="h3"
        component="h3"
        sx={{ pb: 1.75, mb: 3.5, borderBottom: 1, borderColor: 'divider', fontFamily: mono, fontWeight: 500, fontSize: 13, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}
      >
        {label}
      </Typography>
      <Box
        component="ul"
        sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: { xs: '28px', sm: list ? '36px' : '56px 40px' }, gridTemplateColumns: list ? '1fr' : 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))' }}
      >
        {items.map(({ project: p, n }, i) => (
          <Reveal
            key={p.title}
            component="li"
            y={48}
            scale={0.94}
            delay={list ? 0 : (i % 2) * 120}
            sx={{
              minWidth: 0,
              display: 'grid',
              gap: { xs: 2, sm: list ? 3 : 2.25 },
              // Phones get a compact row in both layouts: a small thumbnail beside the text.
              gridTemplateColumns: list ? { xs: '96px minmax(0, 1fr)', sm: '220px 1fr' } : { xs: '96px minmax(0, 1fr)', sm: '1fr' },
              alignItems: 'start',
              pb: { xs: 3.5, sm: list ? 4.5 : 0 },
              borderBottom: { xs: 1, sm: list ? 1 : 0 },
              borderColor: 'divider',
            }}
          >
            <Thumb project={p} />
            <Stack spacing={1.25}>
              <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ fontFamily: mono, fontSize: 12, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                <Box component="span" sx={{ color: 'primary.main' }}>{p.kind}</Box>
                <Box component="span" sx={{ color: 'text.secondary' }}>{n}</Box>
              </Stack>
              <Typography variant="h4" component="h4" sx={{ fontSize: { xs: 22, sm: '2rem' } }}>{p.title}</Typography>
              <Typography color="text.secondary" sx={{ textWrap: 'pretty', fontSize: { xs: 15, sm: '1.0625rem' }, ...(list ? { display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' } : {}) }}>
                {p.summary ?? p.description}
              </Typography>
              <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: '4px 24px' }}>
                {p.url ? <TextLink href={p.url} external>{p.link_label ?? 'View on GitHub'}</TextLink> : null}
                {p.demos?.length ? (
                  <ChoiceMenu label="Try it" ariaLabel={`Try it: ${p.title}`} choices={demoChoices(p)} />
                ) : null}
                <ReadLinks project={p} />
              </Stack>
            </Stack>
          </Reveal>
        ))}
      </Box>
    </Box>
  );
}

/**
 * The featured projects, above the groups on the home page and in the recruiter view: a wide card each, with the case study's key figures, so a
 * hiring manager sees what was built and how well before opening anything.
 */
/** "Dec 16, 2026" in Gilbert's time zone, so the date doesn't shift with the visitor's clock. A plain date stays as written. */
export function updatedLabel(updated: string): string {
  const plain = /^\d{4}-\d{2}-\d{2}$/.test(updated);
  const d = new Date(plain ? `${updated}T12:00:00Z` : updated);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: plain ? 'UTC' : 'America/New_York' });
}

function Featured({ label, items, layout }: { label: string; items: Numbered[]; layout: Layout }) {
  if (!items.length) return null;
  const list = layout === 'list';
  return (
    // id="featured" is a stop of its own on the home page's guided tour (TourGuide).
    <Box id="featured" sx={{ mb: 8 }}>
      <Typography
        variant="h3"
        component="h3"
        sx={{ pb: 1.75, mb: 3.5, borderBottom: 1, borderColor: 'divider', fontFamily: mono, fontWeight: 500, fontSize: 13, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}
      >
        {label}
      </Typography>
      <Box
        component="ul"
        data-layout={layout}
        sx={{
          listStyle: 'none',
          m: 0,
          p: 0,
          display: 'grid',
          gap: list ? { xs: 6, md: 8 } : { xs: 4, md: 5 },
          gridTemplateColumns: list ? '1fr' : 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
        }}
      >
        {items.map(({ project: p, n }) => {
          const study = caseStudyHref(p);
          const facts = p.case_study?.facts?.slice(0, 3) ?? [];
          return (
            <Reveal
              key={p.title}
              component="li"
              y={48}
              scale={0.96}
              sx={{
                minWidth: 0,
                display: 'grid',
                gap: { xs: 2, md: 4 },
                gridTemplateColumns: { xs: '96px minmax(0, 1fr)', sm: list ? '220px minmax(0, 1fr)' : '1fr' },
                alignItems: 'start',
                pb: { xs: 3.5, sm: list ? 4.5 : 0 },
                borderBottom: { xs: 1, sm: list ? 1 : 0 },
                borderColor: 'divider',
              }}
            >
              <Thumb project={p} />
              <Stack spacing={1.5} sx={{ minWidth: 0 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ fontFamily: mono, fontSize: 12, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                  <Box component="span" sx={{ color: 'primary.main' }}>{p.kind}</Box>
                  <Box component="span" sx={{ color: 'text.secondary' }}>{n}</Box>
                </Stack>
                <Typography variant="h4" component="h4" sx={{ fontSize: { xs: 24, sm: '2.25rem' } }}>{p.title}</Typography>
                {p.updated ? (
                  <Typography sx={{ fontFamily: mono, fontSize: 12, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' }}>
                    Latest update <time dateTime={p.updated}>{updatedLabel(p.updated)}</time>
                  </Typography>
                ) : null}
                <Typography color="text.secondary" sx={{ textWrap: 'pretty', fontSize: { xs: 15, sm: '1.0625rem' }, ...(list ? { display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' } : {}) }}>
                  {p.case_study?.lede ?? p.summary ?? p.description}
                </Typography>
                {facts.length ? (
                  <Box component="dl" sx={{ m: 0, pt: 1, display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: `repeat(${facts.length}, minmax(0, 1fr))` } }}>
                    {facts.map((f) => (
                      <Box key={f.label} sx={{ borderTop: 1, borderColor: 'divider', pt: 1.25 }}>
                        <Box component="dt" sx={{ fontFamily: mono, fontWeight: 500, fontSize: 22, color: 'text.primary', lineHeight: 1.2 }}>{f.value}</Box>
                        <Box component="dd" sx={{ m: 0, mt: 0.5, fontSize: 14, color: 'text.secondary', lineHeight: 1.45 }}>{f.label}</Box>
                      </Box>
                    ))}
                  </Box>
                ) : null}
                <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: '4px 24px', pt: 1 }}>
                  {study ? <TextLink href={study} aria-label={`Read the case study: ${p.title}`}>Read the case study</TextLink> : null}
                  {p.demos?.length ? <ChoiceMenu label="Try it" ariaLabel={`Try it: ${p.title}`} choices={demoChoices(p)} /> : null}
                  {p.url ? <TextLink href={p.url} external>{p.link_label ?? 'View on GitHub'}</TextLink> : null}
                </Stack>
              </Stack>
            </Reveal>
          );
        })}
      </Box>
    </Box>
  );
}

/** The case study and the write-up share one "Read more" menu, like "Try it" and "Resume". With only one of them it stays a plain link. */
function ReadLinks({ project: p }: { project: Project }) {
  const study = caseStudyHref(p);
  const article = p.article_url && p.article_url !== study ? p.article_url : null;
  if (study && article) {
    const host = /medium\.com/.test(article) ? 'on Medium' : 'external article';
    return (
      <ChoiceMenu
        label="Read more"
        ariaLabel={`Read more about ${p.title}`}
        choices={[
          { label: 'Case study', hint: 'on this site', href: study },
          { label: 'Write-up', hint: host, href: article, external: true },
        ]}
      />
    );
  }
  if (study) return <TextLink href={study} aria-label={`Read more about ${p.title}`}>Read more</TextLink>;
  if (article) return <TextLink href={article} external aria-label={`Read the write-up for ${p.title}`}>Read the write-up</TextLink>;
  return null;
}

/** On a phone the grid is one column, so it looks the same as the list but with pictures; start in the list. */
export function defaultLayout(): Layout {
  return typeof window !== 'undefined' && window.matchMedia?.('(max-width: 599.95px)').matches ? 'list' : 'grid';
}

const GROUPS = [
  { label: 'Design work', test: (p: Project) => p.category === 'design' },
  { label: 'Development work', test: (p: Project) => p.category !== 'design' && p.category !== 'games' },
  { label: 'Game development', test: (p: Project) => p.category === 'games' },
];

/**
 * Projects split into their groups and numbered. By default a number follows the project's place in
 * site.toml; with `inOrder` the numbers follow the order on the page, so the first card shown is 01.
 */
export function groupProjects(projects: Project[], inOrder = false): { label: string; items: Numbered[]; featured?: boolean }[] {
  const pad = (i: number) => String(i + 1).padStart(2, '0');
  const sourceNumbered = projects.map((project, i) => ({ project, n: pad(i) }));
  // Both the 3D home page and the recruiter view lead with the featured projects (the three with the
  // latest updates, newest first), and the groups below leave them out.
  const time = (p: Project) => (p.updated ? Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(p.updated) ? `${p.updated}T00:00:00Z` : p.updated) : 0);
  const featured = sourceNumbered.filter((x) => x.project.featured).sort((a, b) => time(b.project) - time(a.project));
  const rest = sourceNumbered.filter((x) => !x.project.featured);
  const groups = [
    ...(featured.length ? [{ label: 'Featured work', items: featured, featured: true }] : []),
    ...GROUPS.map((g) => ({ label: g.label, items: rest.filter((x) => g.test(x.project)) })),
  ];
  if (!inOrder) return groups;
  let i = 0;
  return groups.map((g) => ({ ...g, items: g.items.map((x) => ({ ...x, n: pad(i++) })) }));
}

export default function Projects({ projects, recruiter = false }: { projects: Project[]; recruiter?: boolean }) {
  const [layout, setLayout] = useState<Layout>(defaultLayout);
  const toggle = (
    <ToggleButtonGroup
      size="small"
      exclusive
      value={layout}
      onChange={(_, v: Layout | null) => v && setLayout(v)}
      aria-label="Project layout"
      sx={{ '& .MuiToggleButton-root': { px: 1.75, color: 'text.primary' } }}
    >
      <ToggleButton value="grid">Grid</ToggleButton>
      <ToggleButton value="list">List</ToggleButton>
    </ToggleButtonGroup>
  );
  return (
    <Section id="work" title="Projects" n="Chapter 01" action={toggle}>
      {groupProjects(projects, recruiter).map((g) =>
        g.featured ? <Featured key={g.label} label={g.label} layout={layout} items={g.items} /> : <Group key={g.label} label={g.label} layout={layout} items={g.items} />,
      )}
    </Section>
  );
}
