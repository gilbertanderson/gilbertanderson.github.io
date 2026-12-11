import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import raw from './tokens.json';
// @ts-expect-error plain .mjs script, no types
import { tokensCss } from '../../scripts/tokens-css.mjs';
import { REIGN } from './sites';
import { execFileSync } from 'node:child_process';

describe('design tokens', () => {
  it('public/design/tokens.css is generated from tokens.json (run npm run tokens:css)', () => {
    const file = readFileSync(resolve(__dirname, '../../public/design/tokens.css'), 'utf8');
    expect(file).toBe(tokensCss(raw));
  });

  it('the design2code output (theme.mui.ts, theme.css, theme.ts) is generated from tokens.json (run npm run design2code)', () => {
    expect(() => execFileSync('node', [resolve(__dirname, '../../scripts/design2code/generate.mjs'), '--check'])).not.toThrow();
  });

  it('every app\'s design2code output is in sync with tokens.json (run node design-sync/sync.mjs --all)', () => {
    const sync = resolve(__dirname, '../../../design-sync/tokens.json');
    expect(readFileSync(sync, 'utf8')).toBe(readFileSync(resolve(__dirname, 'tokens.json'), 'utf8'));
    expect(() => execFileSync('node', [resolve(__dirname, '../../../design-sync/sync.mjs'), '--all', '--check'])).not.toThrow();
  });

  it('the design2code MUI palette carries the brand status colors, not MUI defaults', () => {
    const mui = readFileSync(resolve(__dirname, 'generated/theme.mui.ts'), 'utf8');
    for (const hex of [raw.color.light['ok-ink'].$value, raw.color.light['bad-ink'].$value, raw.color.light['warn-ink'].$value, raw.color.light['info-ink'].$value]) expect(mui).toContain(hex);
  });

  it('light and dark define the same color names, each with a description', () => {
    expect(Object.keys(raw.color.dark)).toEqual(Object.keys(raw.color.light));
    for (const scheme of [raw.color.light, raw.color.dark, raw.color.inverse, raw.color.hue])
      for (const [name, t] of Object.entries(scheme)) expect((t as { $description?: string }).$description, name).toBeTruthy();
  });

  it("every Reign mapping names a real token", () => {
    for (const row of REIGN) {
      const [group, key] = row.token.split('.') as ['color' | 'inverse', string];
      const g = group === 'inverse' ? raw.color.inverse : raw.color.light;
      expect(g, row.token).toHaveProperty(key);
    }
  });
});
