import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * src/content.json is generated from backend/content/site.toml by `npm run gen`. A stale copy makes
 * other tests fail for reasons that have nothing to do with the change under test, so say so plainly.
 */
describe('generated content', () => {
  it('is newer than site.toml (run `npm run gen` if this fails)', () => {
    const toml = statSync(resolve(__dirname, '../../backend/content/site.toml')).mtimeMs;
    const json = statSync(resolve(__dirname, 'content.json')).mtimeMs;
    expect(json, 'src/content.json is older than backend/content/site.toml: run `npm run gen`').toBeGreaterThanOrEqual(toml);
  });
});
