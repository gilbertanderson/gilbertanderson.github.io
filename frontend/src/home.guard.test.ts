import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Fixed rule from Gilbert (AGENTS.md, src/design/README.md "Home page"): the home page is the 3D site,
 * with the tunnel intro hero, the 3D block background and the guided tour. PR 207 swapped the recruiter
 * view onto the home page and moved the 3D version to /3d/ without him asking; it was reverted.
 * Do not edit this test to let another view replace the home page. Other views get their own path.
 */
const read = (p: string) => readFileSync(resolve(__dirname, p), 'utf8');

describe('home page', () => {
  it('index.html loads src/main.tsx', () => {
    expect(read('../index.html')).toMatch(/<script type="module" src="\/src\/main\.tsx"><\/script>/);
  });

  it('renders the 3D site: tunnel intro, 3D background and guided tour, not the recruiter view', () => {
    const main = read('main.tsx');
    expect(main).toMatch(/import TunnelIntro from '\.\/v3\/TunnelIntro'/);
    expect(main).toMatch(/import Background from '\.\/v3\/Background'/);
    expect(main).toMatch(/intro=\{<TunnelIntro\b/);
    expect(main).toMatch(/background=\{<Background \/>\}/);
    expect(main).toMatch(/\bguided\b/);
    expect(main).not.toMatch(/\brecruiter\b/);
  });
});
