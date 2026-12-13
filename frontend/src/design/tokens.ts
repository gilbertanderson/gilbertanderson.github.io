import raw from './tokens.json';

/** The design tokens, read from tokens.json (W3C Design Tokens format). Everything visual starts here. */
type ColorToken = { $value: string; $description?: string };
type SchemeKey =
  | 'bg' | 'bg-alt' | 'surface' | 'ink' | 'soft' | 'muted' | 'faint' | 'line' | 'hover'
  | 'accent' | 'accent-strong' | 'accent-tint' | 'warm' | 'accent-ink'
  | 'ok-bg' | 'ok-line' | 'ok-ink' | 'bad-bg' | 'bad-line' | 'bad-ink'
  | 'warn-bg' | 'warn-line' | 'warn-ink' | 'info-bg' | 'info-line' | 'info-ink'
  | 'primary-hover' | 'primary-hover-ink';
type Scheme = Record<SchemeKey, ColorToken>;
type InverseKey = 'bg' | 'bg-on-dark' | 'ink' | 'muted' | 'line' | 'control' | 'accent' | 'warm' | 'accent-ink';
type HueKey = 'blue' | 'violet' | 'teal' | 'orange' | 'magenta';

const values = <K extends string>(group: Record<K, ColorToken>) =>
  Object.fromEntries(Object.entries<ColorToken>(group).map(([k, t]) => [k, t.$value])) as Record<K, string>;
// A family name with a space is quoted in CSS; generic names and single words are not.
const stack = (names: string[]) => names.map((n) => (/\s/.test(n) ? `"${n}"` : n)).join(', ');

export const schemes = { light: raw.color.light as Scheme, dark: raw.color.dark as Scheme };
export const colors = {
  light: values(schemes.light),
  dark: values(schemes.dark),
  chapterContact: raw.color.chapter.contact.$value,
};
/** The dark band (contact, footers). Dark in both schemes, so its colors are fixed. */
export const inverse = values(raw.color.inverse as Record<InverseKey, ColorToken>);
/** Chapter and chart hues. Decorative only, never text. */
export const hues = values(raw.color.hue as Record<HueKey, ColorToken>);
export const fonts = { display: stack(raw.font.display.$value), text: stack(raw.font.text.$value), mono: stack(raw.font.mono.$value) };
export const radius = { sm: raw.radius.sm.$value.value, lg: raw.radius.lg.$value.value };
export const size = { touch: raw.size.touch.$value.value, cta: raw.size.cta.$value.value };
/** Keyboard focus ring: drawn with :focus-visible on every control, in the accent color. */
export const focus = { width: raw.focus.width.$value.value, offset: raw.focus.offset.$value.value };
export const breakpoints = { sm: raw.breakpoint.sm.$value.value, md: raw.breakpoint.md.$value.value, lg: raw.breakpoint.lg.$value.value, xl: raw.breakpoint.xl.$value.value };
/** Link underline: offset and thickness. */
export const link = { offset: raw.link.underlineOffset.$value.value, thickness: raw.link.underlineThickness.$value.value };
export const motion = {
  ease: `cubic-bezier(${raw.motion.ease.$value.join(',')})`,
  rise: raw.motion.rise.$value.value,
  stagger: raw.motion.stagger.$value.value,
  fade: raw.motion.fade.$value.value,
  fast: raw.motion.fast.$value.value,
  base: raw.motion.base.$value.value,
  slow: raw.motion.slow.$value.value,
  ambient: raw.motion.ambient.$value.value,
};
export const descriptions = { light: schemes.light, dark: schemes.dark, inverse: raw.color.inverse, hue: raw.color.hue };
export default raw;
