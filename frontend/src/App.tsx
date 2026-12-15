import { useMemo, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import { CHAPTERS, EASE, useStory } from './motion';
import SkipLink from './components/SkipLink';
import CssBaseline from '@mui/material/CssBaseline';
import GlobalStyles from '@mui/material/GlobalStyles';
import { ThemeProvider } from '@mui/material/styles';
import type { SiteContent } from './client/siteApi';
import { CONTACT_ENABLED } from './config';
import About from './components/About';
import Build, { BuildContext } from './components/Build';
import CareerArc from './components/CareerArc';
import Contact from './components/Contact';
import Experience from './components/Experience';
import Footer from './components/Footer';
import Header from './components/Header';
import HowBuilt from './components/HowBuilt';
import LinkedInPosts from './components/LinkedInPosts';
import Questions from './components/Questions';
import Profile from './components/Profile';
import Projects from './components/Projects';
import BlocksBackground from './components/BlocksBackground';
import Stats, { isFigure } from './components/Stats';
import { ChapterRail, StoryScrubber } from './components/StoryNav';
import Tools from './components/Tools';
import TourGuide from './components/TourGuide';
import Writing from './components/Writing';
import { makeTheme, dur } from './theme';

type Props = {
  content: SiteContent;
  contactEnabled?: boolean;
  /** Shown before the profile, e.g. the 3D tunnel intro. */
  intro?: ReactNode;
  /** Replaces the falling-blocks background; the home page passes the blocks with the 3D scene on top. */
  background?: ReactNode;
  /** The guided build: sections assemble as they are reached and a tour bar leads through them. */
  guided?: boolean;
  /**
   * The recruiter view (previewed at /v4/): one clear role and pitch up top, projects numbered in page
   * order, a shorter Experience section, and only the header's progress bar instead of four indicators.
   */
  recruiter?: boolean;
};

const REPO = 'https://github.com/gilbertanderson/gilbertanderson.github.io';

export default function App({ content, contactEnabled = CONTACT_ENABLED, intro, background, guided = false, recruiter = false }: Props) {
  const { site, links, projects, experience, stats, story_acts, skill_tracks, writing, tools, core_skills, credentials, how_built, contact, linkedin_posts, questions } = content;
  const linkedinProfile = links.find((l) => /linkedin\.com/.test(l.url))?.url;
  const theme = useMemo(() => makeTheme(site.accent, site.accent_on_dark), [site.accent, site.accent_on_dark]);
  // Follow the visitor's browser theme; browsers that report no preference get dark.
  const { progress, active } = useStory();
  const defaultMode = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'system' : 'dark';

  return (
    <ThemeProvider
      theme={theme}
      defaultMode={defaultMode}
      // New keys, so choices saved by the old toggle are ignored and everyone starts on their browser theme.
      modeStorageKey="ga-color-mode"
      colorSchemeStorageKey="ga-color-scheme"
    >
      <CssBaseline />
      {/* The page color lives on <html> so the chapter glow can sit between it and the content. */}
      {/* Keyboard focus is scrolled clear of the sticky header and, when guided, the tour bar. */}
      <GlobalStyles styles={{ body: { backgroundColor: 'transparent' }, html: { scrollPaddingTop: '76px', scrollPaddingBottom: guided ? '100px' : '24px' }, '[tabindex="-1"]:focus': { outline: 'none' } }} />
      <SkipLink href={intro ? '#top' : '#main'}>{intro ? 'Skip intro' : 'Skip to content'}</SkipLink>
      <ChapterTint active={active} />
      {background ?? <BlocksBackground />}
      <Header name={site.name} avatar={site.avatar} progress={progress} active={active} resume={site.resume} resumePdf={site.resume_pdf} />
      {recruiter ? null : <ChapterRail active={active} />}
      {recruiter ? null : guided ? <TourGuide active={active} /> : <StoryScrubber progress={progress} active={active} />}
      <BuildContext.Provider value={guided}>
      <Box component="main" id="main">
        {intro}
        <Build seed={3}>
          <Profile site={site} links={links} credentials={stats?.filter((x) => !isFigure(x))} recruiter={recruiter} email={contact.email} />
        </Build>
        <Projects projects={projects} recruiter={recruiter} />
        {site.bio ? <About bio={site.bio} /> : null}
        {stats?.length ? <Stats stats={stats} /> : null}
        {story_acts?.length && experience?.length ? (
          <Build seed={11}>
            <CareerArc acts={story_acts} roles={experience} />
          </Build>
        ) : null}
        {experience?.length ? <Experience roles={experience} tracks={skill_tracks} resume={site.resume} resumePdf={site.resume_pdf} recruiter={recruiter} /> : null}
        {writing?.length ? <Writing articles={writing} /> : null}
        <Tools groups={tools} skills={core_skills} credentials={credentials} />
        {how_built ? <HowBuilt data={how_built} repo={REPO} /> : null}
        {linkedin_posts?.length ? <LinkedInPosts posts={linkedin_posts} profile={linkedinProfile} /> : null}
        {questions?.length ? <Questions questions={questions} /> : null}
        <Build seed={5} band>
          <Contact contact={contact} links={links} formEnabled={contactEnabled} />
        </Build>
      </Box>
      <Footer name={site.name} barRoom={guided} />
      </BuildContext.Provider>
    </ThemeProvider>
  );
}

/**
 * A soft glow behind the page that takes each chapter's color. One layer per chapter, cross-faded,
 * because CSS cannot animate between two gradients directly.
 */
function ChapterTint({ active }: { active: number }) {
  return (
    <Box aria-hidden="true" sx={{ position: 'fixed', inset: 0, zIndex: -1, pointerEvents: 'none' }}>
      {CHAPTERS.map((c, i) => (
        <Box
          key={c.id}
          sx={{
            position: 'absolute',
            inset: 0,
            opacity: i === active ? 1 : 0,
            transition: `opacity ${dur.ambient} ${EASE}`,
            background: `radial-gradient(60vmax 50vmax at ${i % 2 ? '8%' : '92%'} 12%, color-mix(in srgb, ${c.hue} 13%, transparent), transparent 70%)`,
          }}
        />
      ))}
    </Box>
  );
}
