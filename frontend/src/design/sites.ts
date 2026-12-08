/**
 * Where each site gets its tokens. gilbertanderson.com and the StrikeWorks page import
 * tokens.json through theme.ts. reignpropertyholdings.com is static HTML and CSS, so it
 * keeps its own custom-property names; this table is the contract between the two, and
 * Reign's test/design-tokens.test.mjs checks its CSS against it.
 */
export type SiteRow = { token: string; reign: string; note?: string };

export const SITES = [
  { name: 'gilbertanderson.com', url: 'https://gilbertanderson.com/', how: 'React + MUI. theme.ts builds the MUI theme from tokens.json.' },
  { name: 'StrikeWorks Studio', url: 'https://gilbertanderson.com/strikeworks/', how: 'Same app and theme as the main site; its whole page is a story here.' },
  { name: 'Reign Property Holdings', url: 'https://reignpropertyholdings.com/', how: 'Static HTML. public/v2/css/base.css mirrors the tokens as custom properties, listed below.' },
] as const;

export const REIGN: SiteRow[] = [
  { token: 'color.bg', reign: '--bg' },
  { token: 'color.bg-alt', reign: '--bg-alt' },
  { token: 'color.surface', reign: '--surface' },
  { token: 'color.ink', reign: '--ink-900' },
  { token: 'color.soft', reign: '--ink-700' },
  { token: 'color.muted', reign: '--ink-500' },
  { token: 'color.faint', reign: '--ink-300' },
  { token: 'color.line', reign: '--line' },
  { token: 'color.accent', reign: '--blue-600' },
  { token: 'color.accent-strong', reign: '--blue-700' },
  { token: 'color.accent-tint', reign: '--blue-50' },
  { token: 'color.warm', reign: '--warm' },
  { token: 'color.bg', reign: '--on-ink', note: 'Label on the solid ink button.' },
  { token: 'color.ok-bg', reign: '--status-ok-bg' },
  { token: 'color.ok-line', reign: '--status-ok-line' },
  { token: 'color.ok-ink', reign: '--status-ok-ink' },
  { token: 'color.bad-bg', reign: '--status-bad-bg' },
  { token: 'color.bad-line', reign: '--status-bad-line' },
  { token: 'color.bad-ink', reign: '--status-bad-ink' },
  { token: 'inverse.ink', reign: '.footer-pitch', note: 'Footer band text. Reign uses #ECECEA (the dark-scheme ink); close, but not the token.' },
  { token: 'inverse.warm', reign: '.footer-pitch a' },
];
