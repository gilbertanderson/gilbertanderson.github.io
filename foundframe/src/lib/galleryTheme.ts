// A guest gallery takes on its event's branding. Every color goes through
// color.ts, so text stays at WCAG AA whatever accent the photographer picks.

import type { CSSProperties } from 'react';
import { ensureContrast, fillWithText } from './color';
import type { Brand } from './types';

export function galleryVars(brand: Brand): CSSProperties {
  const light = brand.mode === 'light';
  const ground = light ? '#F7F7F4' : '#15171A';
  const surface = light ? '#FFFFFF' : '#1F2226';
  const { fill, text } = fillWithText(brand.accent);
  return {
    '--g-ground': ground,
    '--g-surface': surface,
    '--g-ink': light ? '#1E2328' : '#EEF0F2',
    '--g-muted': light ? '#59616B' : '#A9B1BA',
    '--g-line': light ? '#D5DAD8' : '#363B41',
    '--g-accent': ensureContrast(brand.accent, [ground, surface], 4.5),
    '--g-fill': fill,
    '--g-on-fill': text,
    colorScheme: light ? 'light' : 'dark',
  } as CSSProperties;
}
