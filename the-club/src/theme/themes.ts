// Theme engine. A theme is a handful of base colors plus a type and corner
// style; everything else (hover states, tints, text-on-fill colors, club
// overrides) is derived here and written to CSS custom properties. Derived
// colors go through ensureContrast, so a custom accent or a club's colors can
// never push text below WCAG AA.

import { contrast, ensureContrast, fillWithText, mix, rgba } from './color';

export type DisplayFont = 'didone' | 'condensed' | 'sans';
export type Corners = 'square' | 'soft' | 'round';
export type TextSize = 'default' | 'large' | 'larger';

export interface ThemePreset {
  id: string;
  name: string;
  blurb: string;
  dark: boolean;
  ground: string;
  surface: string;
  surface2: string;
  ink: string;
  inkMuted: string;
  line: string;
  field: string;
  fieldLine: string;
  primary: string;
  accent: string;
  display: DisplayFont;
  corners: Corners;
  /** Extra-visible focus and underlined links. */
  highContrast?: boolean;
}

export const PRESETS: ThemePreset[] = [
  {
    id: 'black-tie',
    name: 'Black Tie',
    blurb: 'Lacquer, champagne and gilt.',
    dark: true,
    ground: '#0F0D0B',
    surface: '#191613',
    surface2: '#25201B',
    ink: '#F2EADB',
    inkMuted: '#B8AD9A',
    line: '#342E27',
    field: '#14110E',
    fieldLine: '#7F7464',
    primary: '#C9A45C',
    accent: '#9B1C26',
    display: 'didone',
    corners: 'soft',
  },
  {
    id: 'invitation',
    name: 'Invitation',
    blurb: 'Ivory stock and an oxblood seal.',
    dark: false,
    ground: '#F4EFE5',
    surface: '#FFFDF8',
    surface2: '#EAE2D2',
    ink: '#1D1815',
    inkMuted: '#5A5047',
    line: '#DCD1BE',
    field: '#FFFDF8',
    fieldLine: '#8A7D6B',
    primary: '#8C1D25',
    accent: '#A8823F',
    display: 'didone',
    corners: 'square',
  },
  {
    id: 'night-game',
    name: 'Night Game',
    blurb: 'Stadium gold under the lights.',
    dark: true,
    ground: '#121820',
    surface: '#1A222C',
    surface2: '#242E3A',
    ink: '#EEF2F6',
    inkMuted: '#A9B4C0',
    line: '#2E3A48',
    field: '#161E27',
    fieldLine: '#73808F',
    primary: '#F0B93B',
    accent: '#4FB6A8',
    display: 'condensed',
    corners: 'soft',
  },
  {
    id: 'riviera',
    name: 'Riviera',
    blurb: 'Pool blue and coral by daylight.',
    dark: false,
    ground: '#E7F0F2',
    surface: '#F8FCFD',
    surface2: '#D8E7EA',
    ink: '#0E2A33',
    inkMuted: '#44606A',
    line: '#C5D9DE',
    field: '#F3F9FA',
    fieldLine: '#728D95',
    primary: '#0E6B82',
    accent: '#E4694E',
    display: 'didone',
    corners: 'round',
  },
  {
    id: 'billiard-room',
    name: 'Billiard Room',
    blurb: 'Green felt and copper, after hours.',
    dark: true,
    ground: '#0F241D',
    surface: '#152F26',
    surface2: '#1E3D32',
    ink: '#F2EDE1',
    inkMuted: '#B3C0B6',
    line: '#2A4A3E',
    field: '#122A21',
    fieldLine: '#6F8B7F',
    primary: '#EE8B5F',
    accent: '#D9B65A',
    display: 'condensed',
    corners: 'soft',
  },
  {
    id: 'high-contrast',
    name: 'High Contrast',
    blurb: 'Black on white, square edges, strong focus.',
    dark: false,
    ground: '#FFFFFF',
    surface: '#FFFFFF',
    surface2: '#EFEFEF',
    ink: '#000000',
    inkMuted: '#2E2E2E',
    line: '#6B6B6B',
    field: '#FFFFFF',
    fieldLine: '#000000',
    primary: '#0B3D91',
    accent: '#0B3D91',
    display: 'sans',
    corners: 'square',
    highContrast: true,
  },
];

export const ACCENT_SWATCHES = ['#C9A45C', '#E3C99A', '#8C1D25', '#C23A3F', '#1F6B4F', '#2D4E9B', '#6A3E9B', '#C26A7A'];

export interface AppearancePrefs {
  themeId: string;
  /** null = the theme's own primary. */
  accent: string | null;
  display: DisplayFont | 'theme';
  corners: Corners | 'theme';
  textSize: TextSize;
  /** Recolor club pages, buttons and tabs in each club's own colors. */
  clubColors: boolean;
  reduceMotion: boolean;
}

export const DEFAULT_PREFS: AppearancePrefs = {
  themeId: 'black-tie',
  accent: null,
  display: 'theme',
  corners: 'theme',
  textSize: 'default',
  clubColors: true,
  reduceMotion: false,
};

const KEY = 'theclub_appearance_v1';

export function loadPrefs(): AppearancePrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = { ...DEFAULT_PREFS, ...JSON.parse(raw) } as AppearancePrefs;
      if (!PRESETS.some((t) => t.id === p.themeId)) p.themeId = DEFAULT_PREFS.themeId;
      return p;
    }
  } catch {
    /* storage blocked or bad JSON: use defaults */
  }
  return { ...DEFAULT_PREFS };
}

export function savePrefs(p: AppearancePrefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

export const presetById = (id: string) => PRESETS.find((t) => t.id === id) ?? PRESETS[0];

const FONTS: Record<DisplayFont, string> = {
  didone: "'Bodoni Moda Variable', 'Didot', 'Bodoni 72', Georgia, serif",
  condensed: "'Big Shoulders Display', 'Arial Narrow', sans-serif",
  sans: "'Atkinson Hyperlegible Next Variable', system-ui, sans-serif",
};

// Display faces differ a lot in width, so each gets its own size and tracking.
const DISPLAY_TUNING: Record<DisplayFont, { scale: number; weight: number; tracking: string }> = {
  didone: { scale: 1, weight: 560, tracking: '-0.012em' },
  condensed: { scale: 1.16, weight: 800, tracking: '0.004em' },
  sans: { scale: 0.9, weight: 750, tracking: '-0.015em' },
};

const RADII: Record<Corners, [string, string, string]> = {
  square: ['0px', '2px', '2px'],
  soft: ['6px', '10px', '16px'],
  round: ['10px', '16px', '24px'],
};

const TEXT_SCALE: Record<TextSize, number> = { default: 1, large: 1.12, larger: 1.25 };

/** Primary-color tokens (text-safe primary, filled buttons, tints) for a base color on a theme. */
export function primaryTokens(base: string, t: ThemePreset): Record<string, string> {
  const tint = t.dark ? 0.2 : 0.11;
  // Primary text also sits on primary-tinted chips and selected cards, so check against those too.
  const textSafe = ensureContrast(base, [t.ground, t.surface, t.surface2, mix(t.ground, base, tint), mix(t.surface, base, tint)], 4.5);
  const { fill, text } = fillWithText(base, t.dark ? t.ground : t.ink);
  const hover = mix(fill, text === '#FFFFFF' ? '#000000' : '#FFFFFF', 0.14);
  return {
    '--primary': textSafe,
    '--primary-fill': fill,
    '--primary-fill-hover': hover,
    '--on-primary': text,
    '--primary-soft': rgba(base, tint),
    '--primary-line': rgba(textSafe, 0.45),
    '--focus': t.highContrast ? '#000000' : ensureContrast(base, [t.ground, t.surface], 3),
  };
}

/** Every CSS variable for the current preferences. */
export function themeVars(p: AppearancePrefs): Record<string, string> {
  const t = presetById(p.themeId);
  const display: DisplayFont = p.display === 'theme' ? t.display : p.display;
  const corners: Corners = p.corners === 'theme' ? t.corners : p.corners;
  const [rs, rm, rl] = RADII[corners];
  const tune = DISPLAY_TUNING[display];
  const status = (c: string) => ensureContrast(c, [t.surface, t.ground], 4.5);
  return {
    '--ground': t.ground,
    '--surface': t.surface,
    '--surface-2': t.surface2,
    '--ink': t.ink,
    '--ink-muted': ensureContrast(t.inkMuted, [t.ground, t.surface, t.surface2], 4.5),
    '--line': t.line,
    '--line-strong': ensureContrast(t.line, [t.surface, t.ground], 3),
    '--field': t.field,
    '--field-line': ensureContrast(t.fieldLine, [t.field, t.surface], 3),
    '--accent': t.accent,
    '--accent-text': ensureContrast(t.accent, [t.ground, t.surface], 4.5),
    '--success': status(t.dark ? '#5CC48A' : '#2E7D4F'),
    '--warning': status(t.dark ? '#E9B44C' : '#9A5B00'),
    '--danger': status(t.dark ? '#F07B6E' : '#B3261E'),
    '--scrim': t.dark ? 'rgba(0, 0, 0, 0.6)' : 'rgba(16, 22, 30, 0.45)',
    '--shadow': t.dark ? '0 10px 30px -12px rgba(0,0,0,.6)' : '0 10px 28px -14px rgba(24,32,43,.35)',
    ...primaryTokens(p.accent ?? t.primary, t),
    '--font-display': FONTS[display],
    '--font-body': FONTS.sans,
    '--display-scale': String(tune.scale),
    '--display-weight': String(tune.weight),
    '--display-tracking': tune.tracking,
    // Script is decoration; High Contrast swaps it for the plain face so every name reads easily.
    '--font-script': t.highContrast ? FONTS.sans : "'Pinyon Script', 'Snell Roundhand', cursive",
    // Invitations and member cards are printed on ivory stock in every theme.
    '--paper': t.highContrast ? '#FFFFFF' : '#F7F2E8',
    '--paper-ink': t.highContrast ? '#000000' : '#1D1815',
    '--paper-muted': t.highContrast ? '#2E2E2E' : '#5A5047',
    '--paper-rule': t.highContrast ? '#000000' : '#B89B62',
    '--r-sm': rs,
    '--r-md': rm,
    '--r-lg': rl,
    '--text-scale': String(TEXT_SCALE[p.textSize]),
  };
}

/** Apply preferences to <html>: variables, color scheme and the browser chrome color. */
export function applyTheme(p: AppearancePrefs) {
  const root = document.documentElement;
  const t = presetById(p.themeId);
  for (const [k, v] of Object.entries(themeVars(p))) root.style.setProperty(k, v);
  root.dataset.theme = t.id;
  root.dataset.scheme = t.dark ? 'dark' : 'light';
  root.dataset.contrast = t.highContrast ? 'high' : 'normal';
  root.dataset.motion = p.reduceMotion ? 'reduce' : 'auto';
  root.style.colorScheme = t.dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t.ground);
}

/**
 * Scoped variables for a club's page and cards: its stripe colors always, and
 * (when the person allows it) its first color as the primary.
 */
export function clubVars(colors: string[], p: AppearancePrefs): React.CSSProperties {
  const t = presetById(p.themeId);
  const [c1, c2, c3] = colors;
  const vars: Record<string, string> = { '--club-1': c1, '--club-2': c2 ?? c1, '--club-3': c3 ?? c2 ?? c1 };
  if (p.clubColors && !t.highContrast) Object.assign(vars, primaryTokens(c1, t));
  return vars as React.CSSProperties;
}

/** For the theme picker preview: does this preset's primary pass on its ground? */
export const presetPasses = (t: ThemePreset) => contrast(ensureContrast(t.primary, t.ground), t.ground) >= 4.5;
