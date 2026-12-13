// The MUI and CSS generators of the design2code skill (github.com/gilbertanderson/design2code,
// skill/theme-convert/SKILL.md, "MUI Generator" and "CSS Generator"), copied so the output is
// produced by the skill's own rules and can be regenerated in CI. Only change: `export`.

const PALETTE_GROUPS = ['primary', 'secondary', 'error', 'warning', 'info', 'success'];
const PALETTE_KEYS = [...PALETTE_GROUPS, 'common', 'grey', 'text', 'divider', 'background', 'action'];
const VARIANTS = ['h1','h2','h3','h4','h5','h6','subtitle1','subtitle2','body1','body2','button','caption','overline'];
const WEIGHT_NAMES = { Thin: 100, ExtraLight: 200, Light: 300, Regular: 400, Medium: 500, SemiBold: 600, Bold: 700, ExtraBold: 800, Black: 900 };

function toPx(value, htmlFontSize = 16) {
  if (typeof value === 'number') return `${value}px`;
  if (typeof value !== 'string') return undefined;
  if (value.endsWith('px')) return value;
  if (value.endsWith('rem')) return `${parseFloat(value) * htmlFontSize}px`;
  return undefined;
}

function toLetterSpacing(value, fontSizePx) {
  if (typeof value !== 'string') return undefined;
  if (value.endsWith('px') || value.endsWith('%')) return value;
  if (value.endsWith('rem')) return `${parseFloat(value) * 16}px`;
  if (value.endsWith('em') && fontSizePx) return `${+(parseFloat(value) * parseFloat(fontSizePx)).toFixed(3)}px`;
  return undefined;
}

function toMuiPalette(colors) {
  const palette = {};
  for (const [group, value] of Object.entries(colors)) {
    if (!PALETTE_KEYS.includes(group)) continue;
    if (typeof value === 'string') { palette[group] = value; continue; }
    const out = {};
    for (const [field, color] of Object.entries(value)) {
      if (field === 'states') continue;
      if (typeof color !== 'string' && typeof color !== 'number') continue;
      out[field === 'contrast' ? 'contrastText' : field] = color;
    }
    palette[group] = out;
  }
  return palette;
}

function toMuiTypography(typography = {}) {
  const { variants = {}, heading, body, fontFamily, htmlFontSize = 16 } = typography;
  const out = {};
  if (fontFamily) out.fontFamily = fontFamily;
  for (const k of ['htmlFontSize', 'fontSize', 'fontWeightLight', 'fontWeightRegular', 'fontWeightMedium', 'fontWeightBold']) {
    if (typeof typography[k] === 'number') out[k] = typography[k];
  }
  const src = { ...variants };
  if (!Object.keys(variants).length) {
    if (heading) src.h1 = heading;
    if (body) src.body1 = body;
  }
  for (const key of VARIANTS) {
    const v = src[key];
    if (!v) continue;
    const fontSize = toPx(v.fontSize, htmlFontSize);
    const weight = typeof v.fontWeight === 'string' ? WEIGHT_NAMES[v.fontWeight] ?? Number(v.fontWeight) : v.fontWeight;
    const entry = {
      fontFamily: v.fontFamily,
      fontSize,
      fontWeight: Number.isFinite(weight) ? weight : undefined,
      lineHeight: typeof v.lineHeight === 'string' && !isNaN(Number(v.lineHeight)) ? Number(v.lineHeight) : v.lineHeight,
      letterSpacing: toLetterSpacing(v.letterSpacing, fontSize),
    };
    out[key] = Object.fromEntries(Object.entries(entry).filter(([, x]) => x !== undefined));
  }
  return out;
}

export function generateMuiTheme(tokens) {
  const themeOptions = {
    palette: toMuiPalette(tokens.colors ?? {}),
    typography: toMuiTypography(tokens.typography),
  };
  const json = JSON.stringify(themeOptions, null, 2);
  return {
    ts: `// theme.mui.ts - generated from theme.ts
import { createTheme, ThemeOptions } from '@mui/material/styles';

export const themeOptions: ThemeOptions = ${json};

export const theme = createTheme(themeOptions);
export default theme;
`,
    json,
  };
}

export function generateCss(tokens) {
  let css = '/* theme.css - CSS Custom Properties */\n:root {\n';
  css += '  /* Colors */\n';
  for (const [group, colors] of Object.entries(tokens.colors || {})) {
    // A string group (divider) is one value; Object.entries on it would list its characters.
    if (typeof colors === 'string') { css += `  --color-${group}: ${colors};\n`; continue; }
    for (const [key, value] of Object.entries(colors)) {
      css += `  --color-${group}-${key}: ${value};\n`;
    }
  }
  css += '\n  /* Typography */\n';
  css += `  --font-family: ${tokens.typography.fontFamily};\n`;
  css += '}\n';
  return css;
}
