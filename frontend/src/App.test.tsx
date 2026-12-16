import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';
import { caseStudyHref } from './components/Projects';
import { isFigure } from './components/Stats';
import { content } from './content';
import { makeStore } from './store/store';
import { API, received, server } from './test/server';

function renderApp(contactEnabled = true) {
  return render(
    <Provider store={makeStore()}>
      <App content={content} contactEnabled={contactEnabled} />
    </Provider>,
  );
}

async function fillForm() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Name'), 'Ada');
  await user.type(screen.getByLabelText('Email'), 'ada@example.com');
  await user.type(screen.getByLabelText('Message'), 'Hello there');
  await user.click(screen.getByRole('button', { name: /send message/i }));
}

beforeEach(() => {
  received.length = 0;
});

describe('App', () => {
  it('renders the profile and every project from the content file', () => {
    renderApp();
    expect(screen.getByRole('heading', { level: 1, name: new RegExp(content.site.name) })).toBeInTheDocument();
    const work = screen.getByRole('region', { name: 'Projects' });
    for (const p of content.projects) {
      expect(within(work).getByRole('heading', { level: 4, name: p.title })).toBeInTheDocument();
    }
  });

  it('nests several positions under one company', () => {
    renderApp();
    const exp = screen.getByRole('region', { name: 'Experience' });
    const caci = content.experience!.find((r) => r.positions?.length)!;
    const company = within(exp).getByRole('heading', { level: 3, name: caci.company });
    // Titles can repeat across companies, so look only inside this company's list item.
    const item = company.closest('li') as HTMLElement;
    for (const p of caci.positions!) {
      expect(within(item).getByRole('heading', { level: 4, name: p.title })).toBeInTheDocument();
    }
  });

  it('toggles dark mode from the header', async () => {
    renderApp();
    const user = userEvent.setup();
    const toggle = screen.getByRole('button', { name: /switch to (light|dark) mode/i });
    const toDark = /dark/i.test(toggle.getAttribute('aria-label') ?? '');
    await user.click(toggle);
    expect(screen.getByRole('button', { name: toDark ? 'Switch to light mode' : 'Switch to dark mode' })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('data-mui-color-scheme', toDark ? 'dark' : 'light');
  });

  // Design rule (see src/design/README.md, "Header"): the theme toggle lives in the sticky header at
  // every width and never moves into the chapter menu. PR 188 moved it on phones; Gilbert reverted that.
  it('keeps the theme toggle in the header on phones', async () => {
    const original = window.matchMedia;
    window.matchMedia = (query: string) =>
      ({
        matches: /max-width:\s*599\.95px/.test(query) || query.includes('max-width: 599.95px'),
        media: query,
        onchange: null,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
        dispatchEvent: () => false,
      }) as MediaQueryList;
    try {
      renderApp();
      const user = userEvent.setup();
      const nav = screen.getByRole('navigation', { name: 'Main' });
      expect(within(nav).getByRole('button', { name: /switch to (light|dark) mode/i })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /open the chapter menu/i }));
      const menu = await screen.findByRole('presentation');
      expect(within(menu).queryByRole('button', { name: /switch to (light|dark) mode/i })).toBeNull();
    } finally {
      window.matchMedia = original;
    }
  });

  it('lists writing with a link to each article', () => {
    renderApp();
    const writing = screen.getByRole('region', { name: 'Writing' });
    const hrefs = within(writing).getAllByRole('link').map((l) => l.getAttribute('href'));
    for (const a of content.writing ?? []) {
      expect(within(writing).getByRole('heading', { level: 3, name: a.title })).toBeInTheDocument();
      // Case studies on this site link by path; articles elsewhere keep their full URL.
      expect(hrefs).toContain(a.url.replace(/^https:\/\/gilbertanderson\.com/, ''));
    }
  });

  it('lets visitors pick the resume format', async () => {
    renderApp();
    const user = userEvent.setup();
    const hero = screen.getByRole('region', { name: new RegExp(content.site.name) });
    await user.click(within(hero).getByRole('button', { name: /resume/i }));
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: /pdf/i })).toHaveAttribute('href', content.site.resume_pdf);
    expect(within(menu).getByRole('menuitem', { name: /word/i })).toHaveAttribute('href', content.site.resume);
  });

  it('keeps a resume control in the sticky navigation', async () => {
    renderApp();
    const user = userEvent.setup();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    await user.click(within(nav).getByRole('button', { name: /download resume/i }));
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: /pdf/i })).toHaveAttribute('href', content.site.resume_pdf);
    expect(within(menu).getByRole('menuitem', { name: /word/i })).toHaveAttribute('href', content.site.resume);
  });

  it('tucks long skill rows behind a "more" button', async () => {
    renderApp();
    const user = userEvent.setup();
    const skills = screen.getByRole('region', { name: 'Skills' });
    const more = within(skills).getAllByRole('button', { name: /more .* skills/i })[0];
    expect(more).toHaveAttribute('aria-expanded', 'false');
    await user.click(more);
    expect(more).toHaveAttribute('aria-expanded', 'true');
  });

  it('shows each core skill as a card with a labelled progress bar', () => {
    renderApp();
    const skills = screen.getByRole('region', { name: 'Skills' });
    const bars = within(skills).getAllByRole('progressbar');
    expect(bars).toHaveLength(content.core_skills!.length);
    content.core_skills!.forEach((s) => {
      const bar = within(skills).getByRole('progressbar', { name: s.name });
      expect(bar).toHaveAttribute('aria-valuenow', String(s.level));
    });
  });

  it('shows LinkedIn posts with a link to each', () => {
    renderApp();
    const section = screen.getByRole('region', { name: 'From LinkedIn' });
    for (const p of content.linkedin_posts ?? []) {
      expect(within(section).getByText(p.text)).toBeInTheDocument();
    }
    const links = within(section).getAllByRole('link', { name: /view on linkedin/i });
    expect(links.map((a) => a.getAttribute('href'))).toEqual((content.linkedin_posts ?? []).map((p) => p.url));
  });

  it('offers a Try it menu with a choice per playable build', async () => {
    renderApp();
    const user = userEvent.setup();
    const withDemos = content.projects.find((p) => (p.demos ?? []).length > 1);
    if (!withDemos) return;
    const work = screen.getByRole('region', { name: 'Projects' });
    // Several projects can have more than one build, so open the menu on this project's own card.
    const card = within(work).getByRole('heading', { level: 4, name: withDemos.title }).closest('li') as HTMLElement;
    await user.click(within(card).getByRole('button', { name: /try it/i }));
    const menu = await screen.findByRole('menu');
    expect(within(menu).getAllByRole('menuitem').map((m) => m.getAttribute('href'))).toEqual((withDemos.demos ?? []).map((d) => d.url));
  });

  it('opens the same Try it menu when you click a project picture with several builds', async () => {
    renderApp();
    const user = userEvent.setup();
    const withDemos = content.projects.find((p) => (p.demos ?? []).length > 1);
    if (!withDemos) return;
    const work = screen.getByRole('region', { name: 'Projects' });
    const card = within(work).getByRole('heading', { level: 4, name: withDemos.title }).closest('li') as HTMLElement;
    // The picture is hidden from screen readers (the labeled controls beside it cover them), so find it by tag.
    await user.click(card.querySelector('button[aria-hidden="true"]') as HTMLElement);
    const menu = await screen.findByRole('menu');
    expect(within(menu).getAllByRole('menuitem').map((m) => m.getAttribute('href'))).toEqual((withDemos.demos ?? []).map((d) => d.url));
  });

  it('puts the case study and the write-up in one Read more menu', async () => {
    renderApp();
    const user = userEvent.setup();
    const both = content.projects.find((p) => {
      const study = caseStudyHref(p);
      return study && p.article_url && p.article_url !== study;
    });
    if (!both) return;
    const work = screen.getByRole('region', { name: 'Projects' });
    const card = within(work).getByRole('heading', { level: 4, name: both.title }).closest('li') as HTMLElement;
    await user.click(within(card).getByRole('button', { name: /read more/i }));
    const menu = await screen.findByRole('menu');
    expect(within(menu).getAllByRole('menuitem').map((m) => m.getAttribute('href'))).toEqual([caseStudyHref(both), both.article_url]);
  });

  it('links each project to its repository', () => {
    renderApp();
    const work = screen.getByRole('region', { name: 'Projects' });
    const hrefs = within(work).getAllByRole('link').map((a) => a.getAttribute('href'));
    const expected = content.projects.flatMap((p) => {
      const study = caseStudyHref(p);
      const article = p.article_url && p.article_url !== study ? p.article_url : null;
      // With both a case study and a write-up, they sit behind the "Read more" menu instead.
      const reads = study && article ? [] : [...(study ? [study] : []), ...(article ? [article] : [])];
      return [
        ...(p.url ? [p.url] : []),
        ...((p.demos ?? []).length === 1 ? [p.demos![0].url] : []),
        ...reads,
      ];
    });
    expect([...hrefs].sort()).toEqual(expected.sort());
  });

  it('hides the contact form when no backend is configured', () => {
    renderApp(false);
    expect(screen.queryByRole('button', { name: /send message/i })).not.toBeInTheDocument();
    const contact = screen.getByRole('region', { name: content.contact.heading });
    expect(within(contact).getByRole('link', { name: 'GitHub' })).toBeInTheDocument();
  });
});

// Clicking through the full page in jsdom sat just under the 5s default; the Featured work card on the
// home page tipped it over when the suite runs in parallel, so give it the contact form's room.
describe('Story navigation', { timeout: 15000 }, () => {
  it('opens a chapter menu listing every chapter and closes it', async () => {
    renderApp();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /open the chapter menu/i }));
    const menu = await screen.findByRole('presentation');
    for (const label of ['Intro', 'Work', 'About', 'Numbers', 'Story', 'Experience', 'Skills', 'Contact']) {
      expect(within(menu).getByRole('link', { name: new RegExp(label) })).toBeInTheDocument();
    }
    for (const label of ['Writing', 'How this is built', 'LinkedIn', 'Q&A']) {
      expect(within(menu).getByRole('link', { name: new RegExp(label) })).toBeInTheDocument();
    }
    await user.click(within(menu).getByRole('button', { name: /close the chapter menu/i }));
    // The menu plays its closing animation before it unmounts and the page is reachable again.
    expect(await screen.findByRole('button', { name: /open the chapter menu/i }, { timeout: 5000 })).toHaveAttribute('aria-expanded', 'false');
  });

  it('gives every chapter a marker on the rail and the scrubber', () => {
    renderApp();
    for (const name of ['Chapters', 'Story progress']) {
      const nav = screen.getByRole('navigation', { name });
      expect(within(nav).getAllByRole('link')).toHaveLength(8);
    }
  });

  it('shows the headline figures in their own chapter', () => {
    renderApp();
    const numbers = screen.getByRole('region', { name: 'In numbers' });
    for (const s of (content.stats ?? []).filter(isFigure)) {
      expect(within(numbers).getByText(s.label)).toBeInTheDocument();
    }
  });

  it('shows the clearance next to the name, not in the numbers', () => {
    renderApp();
    const hero = document.getElementById('top')!;
    const badges = within(hero).getByRole('list', { name: 'Credentials' });
    const clearances = (content.stats ?? []).filter((s) => !isFigure(s));
    expect(clearances.length).toBeGreaterThan(0);
    for (const c of clearances) {
      expect(within(badges).getByText(c.value)).toBeInTheDocument();
      expect(within(screen.getByRole('region', { name: 'In numbers' })).queryByText(c.label)).toBeNull();
    }
  });

  it('switches the projects between grid and list', async () => {
    renderApp();
    const user = userEvent.setup();
    const work = screen.getByRole('region', { name: 'Projects' });
    const list = within(work).getByRole('button', { name: 'List' });
    await user.click(list);
    expect(list).toHaveAttribute('aria-pressed', 'true');
    for (const p of content.projects) {
      expect(within(work).getByRole('heading', { level: 4, name: p.title })).toBeInTheDocument();
    }
  });
});

describe('Projects layout on a phone', () => {
  it('starts in the list when the screen is phone width', () => {
    const original = window.matchMedia;
    window.matchMedia = (query: string) =>
      ({ matches: query.includes('max-width: 599'), media: query, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false }) as MediaQueryList;
    try {
      renderApp();
      const work = screen.getByRole('region', { name: 'Projects' });
      expect(within(work).getByRole('button', { name: 'List' })).toHaveAttribute('aria-pressed', 'true');
    } finally {
      window.matchMedia = original;
    }
  });
});

describe('Scrollytelling', () => {
  it('tells the career as acts, each with its years and story', () => {
    renderApp();
    const story = screen.getByRole('region', { name: 'The story so far' });
    const acts = within(story).getByRole('list', { name: 'Career acts' });
    for (const act of content.story_acts ?? []) {
      expect(within(acts).getByRole('heading', { level: 3, name: act.title })).toBeInTheDocument();
      expect(within(acts).getByText(act.body)).toBeInTheDocument();
    }
  });

  it('gives screen readers every figure in full, whatever the scroll position', () => {
    renderApp();
    const numbers = screen.getByRole('region', { name: 'In numbers' });
    for (const s of (content.stats ?? []).filter(isFigure)) {
      // The animated copy is aria-hidden; the full value is always there for assistive tech.
      expect(within(numbers).getAllByText(s.value, { ignore: '[aria-hidden="true"]' })).toHaveLength(1);
    }
  });
});

describe('Project groups', () => {
  it('puts each project under its group heading', () => {
    renderApp();
    const work = screen.getByRole('region', { name: 'Projects' });
    const groups: Record<string, string> = { design: 'Design work', development: 'Development work', games: 'Game development' };
    for (const p of content.projects) {
      // The featured project (latest update) leads under its own heading and is left out of its group.
      const heading = within(work).getByText(p.featured ? 'Featured work' : groups[p.category ?? 'development']);
      const group = heading.closest('[data-group]') ?? heading.parentElement!;
      expect(within(group as HTMLElement).getAllByText(p.title).length).toBeGreaterThan(0);
    }
  });
});

describe('Questions', () => {
  it('answers each question in its own words section', () => {
    renderApp();
    const region = screen.getByRole('region', { name: 'In my own words' });
    expect(content.questions?.length).toBeGreaterThan(0);
    for (const q of content.questions ?? []) {
      expect(within(region).getByText(q.question)).toBeInTheDocument();
    }
  });
});

// Typing into the form re-renders the whole page in jsdom, which already took ~4.6s of the 5s default
// before this content change, so give these two a little more room.
describe('Contact form', { timeout: 15000 }, () => {
  it('sends the message through the API and confirms', async () => {
    renderApp();
    await fillForm();
    expect(await screen.findByText('Thanks — message sent.')).toBeInTheDocument();
    expect(received).toEqual([{ name: 'Ada', email: 'ada@example.com', message: 'Hello there' }]);
    expect(screen.getByLabelText('Name')).toHaveValue('');
  });

  it('shows an error and keeps the text when the API fails', async () => {
    server.use(http.post(`${API}/api/contact`, () => HttpResponse.json({ detail: 'down' }, { status: 503 })));
    renderApp();
    await fillForm();
    expect(await screen.findByText(/something went wrong/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Message')).toHaveValue('Hello there');
  });
});
