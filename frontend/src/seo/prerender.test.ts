import { describe, expect, it } from 'vitest';
import { content } from '../content';
import { bodyHtml, headTags } from './prerender';

const ldBlocks = (html: string) =>
  [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

describe('home page prerender', () => {
  it('gives the home page a canonical URL and Person, WebSite, project and FAQ data', () => {
    const head = headTags(content);
    expect(head).toContain('<link rel="canonical" href="https://gilbertanderson.com/" />');
    const blocks = ldBlocks(head);
    const types = blocks.map((b) => b['@type']);
    expect(types).toEqual(['Person', 'WebSite', 'ItemList', 'FAQPage']);
    const person = blocks[0];
    expect(person.name).toBe(content.site.name);
    expect(person.jobTitle).toBeTruthy();
    expect(person.worksFor.name).toBe(content.experience![0].company);
    expect(person.sameAs).toEqual(content.links.map((l) => l.url));
    expect(blocks[2].itemListElement).toHaveLength(content.projects.length);
  });

  it('cannot close its own script tag', () => {
    expect(headTags(content).match(/<\/script>/g)).toHaveLength(ldBlocks(headTags(content)).length);
  });

  it('puts the portfolio in plain, linked HTML', () => {
    const doc = new DOMParser().parseFromString(bodyHtml(content), 'text/html');
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    expect(doc.querySelector('h1')!.textContent).toBe(content.site.name);
    const titles = [...doc.querySelectorAll('#work h3')].map((h) => h.textContent);
    expect(titles).toEqual(content.projects.map((p) => p.title));
    for (const p of content.projects.filter((x) => x.slug && x.case_study)) {
      expect(doc.querySelector(`a[href="https://gilbertanderson.com/work/${p.slug}/"]`)).not.toBeNull();
    }
  });
});
