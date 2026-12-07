import raw from './tokens.json';

/** The design tokens, read from tokens.json (W3C Design Tokens format). Everything visual starts here. */
type ColorToken = { $value: string; $description?: string };
type Scheme = Record<'bg' | 'surface' | 'ink' | 'muted' | 'line' | 'hover' | 'accent' | 'warm' | 'accent-ink', ColorToken>;

const value = (t: ColorToken) => t.$value;
// A family name with a space is quoted in CSS; generic names and single words are not.
const stack = (names: string[]) => names.map((n) => (/\s/.test(n) ? `"${n}"` : n)).join(', ');

export const schemes = { light: raw.color.light as Scheme, dark: raw.color.dark as Scheme };
export const colors = {
  light: Object.fromEntries(Object.entries(schemes.light).map(([k, t]) => [k, value(t)])) as Record<keyof Scheme, string>,
  dark: Object.fromEntries(Object.entries(schemes.dark).map(([k, t]) => [k, value(t)])) as Record<keyof Scheme, string>,
  chapterContact: raw.color.chapter.contact.$value,
};
export const fonts = { display: stack(raw.font.display.$value), text: stack(raw.font.text.$value), mono: stack(raw.font.mono.$value) };
export const radius = { sm: raw.radius.sm.$value.value, lg: raw.radius.lg.$value.value };
export const size = { touch: raw.size.touch.$value.value, cta: raw.size.cta.$value.value };
export const descriptions = { light: schemes.light, dark: schemes.dark };
export default raw;
