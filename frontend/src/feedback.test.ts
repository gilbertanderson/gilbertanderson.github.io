import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Every app page carries the same feedback button (interviewer feedback, Dec 17 2026). Each app is
 * served on its own in its tests, so each keeps a copy of frontend/public/feedback.js next to its
 * index.html. The copies must match the master, and each page must load its copy.
 */
const root = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');
const APPS: Array<[string, string]> = [
  ['sharecrops', 'index.html'],
  ['theclub', 'index.html'],
  ['foundframe', 'index.html'],
  ['frontend/public/nutritionscanner', 'index.html'],
  ['frontend/public/restfulapi', 'index.html'],
  ['frontend/public/design2code', 'index.html'],
];

describe('feedback button on every app', () => {
  const master = read('frontend/public/feedback.js');

  it.each(APPS)('%s loads feedback.js and has an identical copy', (dir, page) => {
    expect(read(`${dir}/${page}`)).toMatch(/<script src="feedback\.js" data-app="[^"]+" defer><\/script>/);
    const copy = dir.startsWith('frontend/public/') ? `${dir}/feedback.js` : `${dir}/public/feedback.js`;
    expect(existsSync(resolve(root, copy)), copy).toBe(true);
    expect(read(copy)).toBe(master);
  });

  it('only sends from the visitor\'s own mail app or GitHub, never from the page', () => {
    expect(master).toMatch(/mailto:/);
    expect(master).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon/);
  });
});
