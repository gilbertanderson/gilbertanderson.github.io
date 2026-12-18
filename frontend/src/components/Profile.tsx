import { Fragment } from 'react';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { keyframes } from '@mui/material/styles';
import type { Link, Site, Stat } from '../client/siteApi';
import { chapterClick } from '../chapterClick';
import { EASE } from '../motion';
import { mono, dur, shape, srOnly } from '../theme';
import { ArrowDown } from './Icons';
import ResumeMenu from './ResumeMenu';
import TextLink from './TextLink';
import Wrap from './Wrap';

const rise = keyframes`from { transform: translateY(105%); } to { transform: none; }`;
const fadeUp = keyframes`from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; }`;
const pop = keyframes`from { opacity: 0; transform: scale(.6); } to { opacity: 1; transform: none; }`;
const spin = keyframes`to { transform: rotate(360deg); }`;
const bob = keyframes`0%, 100% { transform: translateY(-3px); } 50% { transform: translateY(3px); }`;

const still = { '@media (prefers-reduced-motion: reduce)': { animation: 'none', opacity: 1, transform: 'none' } };
const enter = (delay: number) => ({ opacity: 0, animation: `${fadeUp} ${dur.fade} ${EASE} ${delay}ms forwards`, ...still });

/**
 * The headline, one word at a time: each word rises out of a mask, and the configured highlight
 * words take the accent color. The text stays one sentence for screen readers.
 */
export function Headline({ text, highlights, warm = [] }: { text: string; highlights: string[]; warm?: string[] }) {
  const marked = new Set(highlights.filter(Boolean).map((w) => w.toLowerCase()));
  const warmed = new Set(warm.filter(Boolean).map((w) => w.toLowerCase()));
  const words = text.split(' ');
  return (
    <>
      {words.map((word, i) => {
        const bare = word.replace(/[^\p{L}\p{N}'-]/gu, '').toLowerCase();
        return (
          <Fragment key={i}>
            <Box component="span" sx={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', pb: '0.08em', mb: '-0.08em' }}>
              <Box
                component="span"
                sx={{ display: 'inline-block', transform: 'translateY(105%)', animation: `${rise} ${dur.rise} ${EASE} ${250 + i * 70}ms forwards`, color: marked.has(bare) ? 'primary.main' : warmed.has(bare) ? 'secondary.main' : undefined, ...still }}
              >
                {word}
              </Box>
            </Box>
            {i < words.length - 1 ? ' ' : null}
          </Fragment>
        );
      })}
    </>
  );
}

/** On a phone, a label like "active clearance with CI polygraph" breaks before "with" instead of wherever it runs out of room. */
function BreakBeforeWith({ text }: { text: string }) {
  const i = text.indexOf(' with ');
  if (i < 0) return <Box component="span">{text}</Box>;
  return (
    <Box component="span">
      {text.slice(0, i)}
      <Box component="span" sx={{ display: { xs: 'block', sm: 'inline' } }}>{' '}{text.slice(i + 1)}</Box>
    </Box>
  );
}

/** A slowly turning ring of text with an arrow in the middle, inviting the visitor to scroll. */
function ScrollCue() {
  const label = 'Scroll to read the story · Scroll to read the story · ';
  return (
    <Box
      component="a"
      href="#work"
      onClick={chapterClick('work')}
      sx={{ position: 'relative', display: { xs: 'none', sm: 'grid' }, placeItems: 'center', width: 116, height: 116, color: 'text.primary', borderRadius: shape.round, ...enter(1400), '&:hover .ring': { animationDuration: '6s' } }}
    >
      <Box component="span" sx={srOnly}>Scroll to read the story</Box>
      <Box component="svg" className="ring" viewBox="0 0 100 100" aria-hidden="true" sx={{ position: 'absolute', inset: 0, width: 1, height: 1, animation: `${spin} 18s linear infinite`, ...still }}>
        <defs>
          <path id="cue-circle" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0" />
        </defs>
        <text style={{ fontFamily: mono, fontSize: 8.4, letterSpacing: 1.6, textTransform: 'uppercase', fill: 'currentColor' }}>
          <textPath href="#cue-circle">{label}</textPath>
        </text>
      </Box>
      <Box sx={{ width: 44, height: 44, borderRadius: shape.round, bgcolor: 'primary.main', color: 'primary.contrastText', display: 'grid', placeItems: 'center' }}>
        <Box sx={{ display: 'grid', animation: `${bob} 1.8s ease-in-out infinite`, ...still }}>
          <ArrowDown width={18} height={18} />
        </Box>
      </Box>
    </Box>
  );
}

type ProfileProps = {
  site: Site;
  links: Link[];
  credentials?: Stat[];
  /** The recruiter view: one role line, a pitch under the headline and an email link beside the resume. */
  recruiter?: boolean;
  email?: string | null;
};

export default function Profile({ site, links, credentials = [], recruiter = false, email }: ProfileProps) {
  const roleLines = recruiter && site.role ? [site.role] : site.title.split(' | ');
  return (
    <Wrap
      component="section"
      id="top"
      aria-labelledby="name-h"
      sx={{ minHeight: { md: 'calc(100svh - 76px)' }, pt: { xs: 6, md: 8 }, pb: { xs: 8, md: 8 }, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: { xs: 3.5, md: 5 }, scrollMarginTop: '60px' }}
    >
      <Stack direction="row" spacing={2} alignItems="center">
        {site.avatar ? (
          <Avatar src={site.avatar} alt={`Photo of ${site.name}`} sx={{ width: 72, height: 72, opacity: 0, animation: `${pop} ${dur.fade} ${EASE} 100ms forwards`, ...still }} />
        ) : null}
        <Box sx={{ minWidth: 0 }}>
          {/* Phones: one role line so the brand and headline reach the first content fold sooner. */}
          <Typography sx={{ fontFamily: mono, fontSize: 13, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'text.secondary', lineHeight: 1.5, ...enter(200) }}>
            <Box component="span" sx={{ display: { xs: 'block', sm: 'none' } }}>{roleLines[0]}</Box>
            <Box component="span" sx={{ display: { xs: 'none', sm: 'contents' } }}>
              {roleLines.map((line) => (
                <Box key={line} component="span" sx={{ display: 'block' }}>{line}</Box>
              ))}
            </Box>
          </Typography>
        </Box>
      </Stack>
      {/* The h1 is display: contents so its name and headline become flex items of this row: name and credentials badge side by side, headline below. */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 1.5 }}>
        <Typography variant="h1" component="h1" id="name-h" sx={{ display: 'contents', fontSize: 'clamp(46px, 7.6vw, 112px)' }}>
          <Box
            component="span"
            sx={{ order: 0, display: 'block', fontFamily: mono, fontWeight: 500, fontSize: 15, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'primary.main', lineHeight: 1.4, ...enter(150) }}
          >
            {site.name}
          </Box>
          <Box component="span" sx={{ order: 2, display: 'block', flexBasis: '100%', mt: 2, fontSize: 'clamp(46px, 7.6vw, 112px)', fontWeight: 'inherit', lineHeight: 'inherit', letterSpacing: 'inherit', maxWidth: '14ch', textWrap: 'balance' }}>
            <Headline text={site.headline} highlights={site.headline_highlights ?? []} warm={site.headline_warm ?? []} />
          </Box>
        </Typography>
        {credentials.length ? (
          <Box component="ul" aria-label="Credentials" sx={{ order: 1, listStyle: 'none', m: 0, p: 0, display: 'flex', flexWrap: 'wrap', gap: 1, ...enter(250) }}>
            {credentials.map((c) => (
              <Box component="li" key={c.label} sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, px: 1.25, py: 0.5, border: 1, borderColor: 'divider', borderRadius: shape.sm, fontSize: { xs: 12, sm: 13 }, color: 'text.secondary' }}>
                <Box component="strong" sx={{ fontFamily: mono, fontWeight: 500, color: 'text.primary' }}>{c.value}</Box>
                <BreakBeforeWith text={c.label} />
              </Box>
            ))}
          </Box>
        ) : null}
      </Box>
      {recruiter && site.pitch ? (
        <Typography sx={{ maxWidth: '62ch', fontSize: { xs: 17, md: 20 }, lineHeight: 1.55, color: 'text.secondary', textWrap: 'pretty', ...enter(900) }}>
          {site.pitch}
        </Typography>
      ) : null}
      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', gap: '12px 28px', ...enter(1000) }}>
          {/* Sticky nav owns the solid Resume CTA; hero keeps a demoted download path among the links. */}
          <ResumeMenu pdf={site.resume_pdf} docx={site.resume} label="Resume" look="link" />
          {recruiter && email ? <TextLink href={`mailto:${email}`}>Email me</TextLink> : null}
          {recruiter ? <TextLink href="/hire/">One-page summary</TextLink> : null}
          {links.map((l) => (
            <TextLink key={l.label} href={l.url} external>{l.label}</TextLink>
          ))}
        </Stack>
        <ScrollCue />
      </Stack>
    </Wrap>
  );
}
