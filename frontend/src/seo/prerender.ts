/**
 * What search engines and AI crawlers read on the home page before (or without) running the app.
 *
 * The site is a React app, so the HTML GitHub Pages serves used to hold an empty <div id="root">.
 * Google renders JavaScript eventually, but most AI crawlers and link previewers never do. At build
 * time the Vite plugin in vite.config.ts puts the output of these functions into index.html:
 *
 *  - headTags(): canonical URL and schema.org JSON-LD (Person, WebSite, the project list, FAQ)
 *  - bodyHtml(): the portfolio as plain, linked HTML inside #root. React replaces it on mount, so
 *    visitors with JavaScript see the app; everyone else, crawlers included, gets real content.
 *
 * Everything comes from the same content.json the app renders, so the two never drift apart.
 */
import type { SiteContent } from '../client/siteApi';

const esc = (s: unknown) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const paragraphs = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

const jsonLd = (data: unknown) =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

export function baseUrl(content: SiteContent) {
  return String(content.site.url).replace(/\/$/, '');
}

/** Where a project's own page is: its case study if it has one, else its first demo hosted on this site. */
export function projectUrl(content: SiteContent, p: SiteContent['projects'][number]): string | null {
  const base = baseUrl(content);
  if (p.slug && p.case_study) return `${base}/work/${p.slug}/`;
  const local = (p.demos ?? []).map((d) => String(d.url)).find((u) => u.startsWith(`${base}/`));
  return local ?? (p.url ? String(p.url) : null);
}

/** The role the site leads with: the newest job's title, or its newest position's. */
function currentRole(content: SiteContent) {
  const job = content.experience?.[0];
  if (!job) return null;
  const title = job.title ?? job.positions?.[0]?.title ?? null;
  return title ? { title, company: job.company } : null;
}

export function headTags(content: SiteContent): string {
  const base = baseUrl(content);
  const { site } = content;
  const role = currentRole(content);
  const bio = paragraphs(site.bio ?? '');
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': `${base}/#person`,
    name: site.name,
    url: `${base}/`,
    ...(site.avatar ? { image: `${base}${site.avatar}` } : {}),
    ...(bio[0] ? { description: bio[0] } : {}),
    ...(role ? { jobTitle: role.title, worksFor: { '@type': 'Organization', name: role.company } } : {}),
    knowsAbout: [...(content.core_skills ?? []).map((s) => s.name)],
    sameAs: content.links.map((l) => String(l.url)),
  };
  const website = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${base}/#website`,
    name: site.name,
    url: `${base}/`,
    description: site.headline,
    author: { '@id': `${base}/#person` },
  };
  const projects = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `Projects by ${site.name}`,
    itemListElement: content.projects.map((p, i) => {
      const url = projectUrl(content, p);
      return {
        '@type': 'ListItem',
        position: i + 1,
        item: {
          '@type': 'CreativeWork',
          name: p.title,
          description: p.summary ?? p.description,
          author: { '@id': `${base}/#person` },
          ...(url ? { url } : {}),
          ...(p.image ? { image: `${base}${p.image}` } : {}),
        },
      };
    }),
  };
  const tags = [`<link rel="canonical" href="${esc(`${base}/`)}" />`, jsonLd(person), jsonLd(website), jsonLd(projects)];
  if (content.questions?.length) {
    tags.push(
      jsonLd({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: content.questions.map((q) => ({
          '@type': 'Question',
          name: q.question,
          acceptedAnswer: { '@type': 'Answer', text: paragraphs(q.answer).join('\n\n') },
        })),
      }),
    );
  }
  return tags.join('\n    ');
}

export function bodyHtml(content: SiteContent): string {
  const { site } = content;
  const role = currentRole(content);
  const out: string[] = ['<div class="prerender">', '<header>'];
  out.push(`<h1>${esc(site.name)}</h1>`);
  out.push(`<p class="role">${esc(site.title)}${role ? ` · ${esc(role.title)}, ${esc(role.company)}` : ''}</p>`);
  out.push(`<p class="headline">${esc(site.headline)}</p>`);
  out.push('</header><main>');
  for (const p of paragraphs(site.bio ?? '')) out.push(`<p>${esc(p)}</p>`);

  out.push('<section id="work"><h2>Work</h2><ul>');
  for (const p of content.projects) {
    const url = projectUrl(content, p);
    const name = url ? `<a href="${esc(url)}">${esc(p.title)}</a>` : esc(p.title);
    out.push(`<li><h3>${name}</h3><p><small>${esc(p.kind)}</small> ${esc(p.summary ?? p.description)}</p></li>`);
  }
  out.push('</ul></section>');

  if (content.experience?.length) {
    out.push('<section id="experience"><h2>Experience</h2><ul>');
    for (const job of content.experience) {
      const titles = job.title ? [job.title] : (job.positions ?? []).map((x) => x.title);
      out.push(`<li><h3>${esc(job.company)}</h3><p>${esc(titles.join(' · '))} · ${esc(job.period)}</p></li>`);
    }
    out.push('</ul></section>');
  }

  if (content.questions?.length) {
    out.push('<section id="questions"><h2>Questions</h2>');
    for (const q of content.questions) {
      out.push(`<h3>${esc(q.question)}</h3>`);
      for (const a of paragraphs(q.answer)) out.push(`<p>${esc(a)}</p>`);
    }
    out.push('</section>');
  }

  out.push('</main><footer><ul>');
  if (site.resume_pdf) out.push(`<li><a href="${esc(site.resume_pdf)}">Resume (PDF)</a></li>`);
  for (const l of content.links) out.push(`<li><a href="${esc(l.url)}">${esc(l.label)}</a></li>`);
  out.push('</ul></footer></div>');
  return out.join('');
}
