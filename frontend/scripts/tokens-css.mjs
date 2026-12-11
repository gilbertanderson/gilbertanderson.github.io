// Writes public/design/tokens.css from src/design/tokens.json, so sites that are not React
// (reignpropertyholdings.com) can use the same tokens as CSS custom properties.
// Served at https://gilbertanderson.com/design/tokens.css. Run: npm run tokens:css
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const stack = (names) => names.map((n) => (/\s/.test(n) ? `"${n}"` : n)).join(', ');
const vars = (prefix, group) => Object.entries(group).map(([k, t]) => `  --ga-${prefix}${k}: ${t.$value};`).join('\n');

export function tokensCss(t) {
  return `/* Generated from src/design/tokens.json by scripts/tokens-css.mjs. Do not edit by hand.
   Light is the default. With no data-theme the OS setting decides; data-theme="light" or
   "dark" on <html> (or MUI's data-mui-color-scheme) overrides it either way. */
:root {
${vars('', t.color.light)}
${vars('inverse-', t.color.inverse)}
${vars('hue-', t.color.hue)}
  --ga-font-display: ${stack(t.font.display.$value)};
  --ga-font-text: ${stack(t.font.text.$value)};
  --ga-font-mono: ${stack(t.font.mono.$value)};
  --ga-radius-sm: ${t.radius.sm.$value.value}px;
  --ga-radius-lg: ${t.radius.lg.$value.value}px;
  --ga-size-touch: ${t.size.touch.$value.value}px;
  --ga-size-cta: ${t.size.cta.$value.value}px;
  --ga-ease: cubic-bezier(${t.motion.ease.$value.join(', ')});
  --ga-rise: ${t.motion.rise.$value.value}ms;
  --ga-stagger: ${t.motion.stagger.$value.value}ms;
  --ga-fade: ${t.motion.fade.$value.value}ms;
  --ga-fast: ${t.motion.fast.$value.value}ms;
  --ga-base: ${t.motion.base.$value.value}ms;
  --ga-slow: ${t.motion.slow.$value.value}ms;
  --ga-ambient: ${t.motion.ambient.$value.value}ms;
  --ga-focus-width: ${t.focus.width.$value.value}px;
  --ga-focus-offset: ${t.focus.offset.$value.value}px;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]):not([data-mui-color-scheme="light"]) {
${vars('', t.color.dark).replace(/^/gm, '  ')}
  }
}
:root[data-theme="dark"], :root[data-mui-color-scheme="dark"] {
${vars('', t.color.dark)}
}
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const t = JSON.parse(readFileSync(here('../src/design/tokens.json'), 'utf8'));
  writeFileSync(here('../public/design/tokens.css'), tokensCss(t));
  console.log('wrote public/design/tokens.css');
}
