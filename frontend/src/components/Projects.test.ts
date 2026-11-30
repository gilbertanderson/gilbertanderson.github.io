import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { thumbHref } from './Projects';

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
