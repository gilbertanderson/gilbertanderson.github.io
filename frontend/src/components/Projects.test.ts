import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Project } from '../client/siteApi';
import { groupProjects, thumbHref } from './Projects';

const toml = readFileSync(resolve(__dirname, '../../../backend/content/site.toml'), 'utf8');
const projects = toml.split('[[projects]]').slice(1).map((block) => block.split(/\n\[\[(?!projects)/)[0]);
const field = (block: string, key: string) => block.match(new RegExp(`^${key} = "([^"]+)"`, 'm'))?.[1];

describe('project pictures', () => {
  it('every project has an image file that exists', () => {
    expect(projects.length).toBeGreaterThan(5);
    for (const block of projects) {
      const title = field(block, 'title');
      const image = field(block, 'image');
      expect(image, `${title} has no image`).toBeTruthy();
      expect(existsSync(resolve(__dirname, '../../public', `.${image}`)), `${title}: ${image} is missing`).toBe(true);
    }
  });

  it('links a picture to the first demo, or the project link without one', () => {
    const base = { title: 't', kind: 'k', description: 'd', category: 'development' };
    expect(thumbHref({ ...base, url: 'https://github.com/x', demos: [{ label: '3D', url: 'https://a/' }, { label: '2D', url: 'https://b/' }] } as never)).toBe('https://a/');
    expect(thumbHref({ ...base, url: 'https://github.com/x' } as never)).toBe('https://github.com/x');
  });
});

describe('groupProjects', () => {
  const p = (title: string, category: 'design' | 'development' | 'games') => ({ title, kind: 'Web', description: 'x', category }) as Project;
  const list = [p('Dev A', 'development'), p('Design A', 'design'), p('Game A', 'games'), p('Design B', 'design')];

  it('numbers by site.toml order by default', () => {
    expect(groupProjects(list)[0].items.map((x) => x.n)).toEqual(['02', '04']);
  });

  it('leads the recruiter view with featured projects, left out of the groups below', () => {
    const withFeatured = [...list, { ...p('Dev B', 'development'), featured: true } as Project];
    const groups = groupProjects(withFeatured, true);
    expect(groups[0]).toMatchObject({ label: 'Featured work', featured: true });
    expect(groups.flatMap((g) => g.items.map((x) => `${x.n} ${x.project.title}`))).toEqual(['01 Dev B', '02 Design A', '03 Design B', '04 Dev A', '05 Game A']);
  });

  it('leads the 3D home page with the featured project too, keeping site.toml numbers', () => {
    const withFeatured = [...list, { ...p('Dev B', 'development'), featured: true } as Project];
    const groups = groupProjects(withFeatured);
    expect(groups[0]).toMatchObject({ label: 'Featured work', featured: true });
    expect(groups.flatMap((g) => g.items.map((x) => `${x.n} ${x.project.title}`))).toEqual(['05 Dev B', '02 Design A', '04 Design B', '01 Dev A', '03 Game A']);
  });

  it('shows up to three featured projects newest first, whatever their site.toml order', () => {
    const f = (title: string, updated: string) => ({ ...p(title, 'development'), featured: true, updated }) as Project;
    const withFeatured = [f('Older', '2026-12-16T07:38:31Z'), ...list, f('Newest', '2026-12-16T11:39:43Z'), f('Middle', '2026-12-16T10:49:26Z')];
    const [first] = groupProjects(withFeatured);
    expect(first.items.map((x) => x.project.title)).toEqual(['Newest', 'Middle', 'Older']);
  });

  it('numbers in page order for the recruiter view', () => {
    const numbers = groupProjects(list, true).flatMap((g) => g.items.map((x) => `${x.n} ${x.project.title}`));
    expect(numbers).toEqual(['01 Design A', '02 Design B', '03 Dev A', '04 Game A']);
  });
});
