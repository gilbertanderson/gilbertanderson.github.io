import { createTheme, type Shadows } from '@mui/material/styles';
import { breakpoints, colors, focus, fonts, inverse, link, motion, radius, size } from './design/tokens';

/**
 * The one MUI theme for gilbertanderson.com and the StrikeWorks page. Every value comes from
 * design/tokens.json (shown and tested in Storybook), so no color, size, radius, duration or curve
 * is typed anywhere else; components reach for these exports instead of writing a number.
 */
const display = fonts.display;
export const mono = fonts.mono;
const L = colors.light;
const D = colors.dark;

/** Corner radii. Two steps plus a circle; MUI's numeric `borderRadius: 2` (a multiple of 4px) is not used. */
export const shape = { sm: `${radius.sm}px`, lg: `${radius.lg}px`, round: '50%' } as const;

/** Text for screen readers only. */
export const srOnly = { position: 'absolute', width: '1px', height: '1px', m: '-1px', p: 0, border: 0, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' } as const;

/** Durations as CSS strings, one name per use. See motion in tokens.json. */
export const dur = {
  fast: `${motion.fast}ms`,
  base: `${motion.base}ms`,
  slow: `${motion.slow}ms`,
  fade: `${motion.fade}ms`,
  rise: `${motion.rise}ms`,
  ambient: `${motion.ambient}ms`,
} as const;
export const ease = motion.ease;

/** Whether the main call to action turns accent blue while the pointer is over it. Reign's CSS keeps it ink; set to 'ink' to match. */
const CTA_HOVER: 'accent' | 'ink' = 'accent';

/** One status per MUI severity, mapped onto the tokens' note colors (all 4.5:1 or better for text). */
const STATUS = [
  { severity: 'success', key: 'ok' },
  { severity: 'error', key: 'bad' },
  { severity: 'warning', key: 'warn' },
  { severity: 'info', key: 'info' },
] as const;

type Key = keyof typeof L;
const tone = (scheme: typeof L, key: 'ok' | 'bad' | 'warn' | 'info') => ({
  main: scheme[`${key}-ink` as Key],
  contrastText: scheme['accent-ink'],
});

const noShadows = Array(25).fill('none') as Shadows;

export function makeTheme(accent = L.accent, accentOnDark = D.accent) {
  return createTheme({
    cssVariables: { colorSchemeSelector: 'data-mui-color-scheme' },
    colorSchemes: {
      light: {
        palette: {
          primary: { main: accent },
          secondary: { main: L.warm },
          success: tone(L, 'ok'),
          error: tone(L, 'bad'),
          warning: tone(L, 'warn'),
          info: tone(L, 'info'),
          background: { default: L.bg, paper: L.surface },
          text: { primary: L.ink, secondary: L.muted },
          divider: L.line,
          action: { hover: L.hover },
        },
      },
      dark: {
        palette: {
          primary: { main: accentOnDark, contrastText: D['accent-ink'] },
          secondary: { main: D.warm },
          success: tone(D, 'ok'),
          error: tone(D, 'bad'),
          warning: tone(D, 'warn'),
          info: tone(D, 'info'),
          background: { default: D.bg, paper: D.surface },
          text: { primary: D.ink, secondary: D.muted },
          divider: D.line,
          action: { hover: D.hover },
        },
      },
    },
    shape: { borderRadius: radius.sm },
    breakpoints: { values: { xs: 0, ...breakpoints } },
    // Hairlines, not shadows (Reign's rule). Menus and the tour bar get a border instead; see MuiPopover and the bar.
    shadows: noShadows,
    transitions: {
      easing: { easeInOut: ease, easeOut: ease, easeIn: ease, sharp: ease },
      duration: {
        shortest: motion.fast,
        shorter: motion.fast,
        short: motion.base,
        standard: motion.base,
        complex: motion.slow,
        enteringScreen: motion.base,
        leavingScreen: motion.fast,
      },
    },
    typography: {
      fontFamily: fonts.text,
      body1: { fontSize: '1.0625rem', lineHeight: 1.6 },
      h1: { fontFamily: display, fontWeight: 600, letterSpacing: '-0.035em', lineHeight: 0.98 },
      // The section heading: 44px on desktop, scaling down to 30px on a phone (Reign's scale).
      h2: { fontFamily: display, fontWeight: 600, fontSize: 'clamp(1.9rem, 3.6vw, 2.75rem)', letterSpacing: '-0.03em', lineHeight: 1.06 },
      h3: { fontFamily: display, fontWeight: 600, fontSize: '1.625rem', letterSpacing: '-0.015em', lineHeight: 1.2 },
      h4: { fontFamily: display, fontWeight: 600, fontSize: '2rem', letterSpacing: '-0.02em', lineHeight: 1.1 },
      // The card title.
      h5: { fontFamily: display, fontWeight: 600, fontSize: '1.4rem', letterSpacing: '-0.02em', lineHeight: 1.2 },
      // The lead paragraph under a headline.
      subtitle1: { fontSize: '1.15rem', lineHeight: 1.6 },
      // The mono kicker above a headline.
      overline: { fontFamily: mono, fontWeight: 500, fontSize: '0.78rem', letterSpacing: '0.08em', lineHeight: 1.6, textTransform: 'uppercase' },
      button: { textTransform: 'none', fontWeight: 600, fontSize: '0.95rem' },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: (theme) => ({
          // Long words and addresses wrap instead of pushing the page wider than a 320px screen (WCAG 1.4.10).
          'p, li, dd, dt, td, th, h1, h2, h3, h4, h5, h6, figcaption, blockquote': { overflowWrap: 'anywhere' },
          // One keyboard focus ring for every control (WCAG 2.4.7, 1.4.11): the accent, 5.4:1 on the page in light and 8.5:1 in dark.
          ':focus-visible': { outline: `${focus.width}px solid ${theme.vars.palette.primary.main}`, outlineOffset: `${focus.offset}px` },
          // The dark bands stay dark in both schemes, so their ring is the on-dark accent.
          '[data-blocks-band] :focus-visible, [data-blocks-band]:focus-visible': { outlineColor: inverse.accent },
          // Everything that moves stops for a visitor who has asked for less motion (WCAG 2.2.2, 2.3.3).
          '@media (prefers-reduced-motion: reduce)': {
            '*, *::before, *::after': { animationDuration: '0.01ms !important', animationIterationCount: '1 !important', transitionDuration: '0.01ms !important', scrollBehavior: 'auto !important' },
          },
        }),
      },
      MuiButtonBase: {
        styleOverrides: {
          // Buttons draw no focus ring of their own, so every one gets the shared one.
          root: ({ theme }) => ({ '&.Mui-focusVisible': { outline: `${focus.width}px solid ${theme.vars.palette.primary.main}`, outlineOffset: `${focus.offset}px` } }),
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: ({ theme }) => ({
            minHeight: size.touch,
            borderRadius: shape.sm,
            padding: `0 22px`,
            ...theme.typography.button,
          }),
          sizeLarge: { minHeight: size.cta, padding: `0 26px`, fontSize: '1rem' },
          sizeSmall: { minHeight: size.touch, padding: `0 16px` },
          // The solid ink button: ink fill, page-colored label, the same in light and dark.
          containedPrimary: ({ theme }) => ({
            backgroundColor: theme.vars.palette.text.primary,
            color: theme.vars.palette.background.default,
            ...(CTA_HOVER === 'accent'
              ? { '@media (hover: hover)': { '&:hover': { backgroundColor: theme.vars.palette.primary.main, color: theme.vars.palette.primary.contrastText } } }
              : { '&:hover': { backgroundColor: theme.vars.palette.text.primary } }),
          }),
          outlined: ({ theme }) => ({
            color: theme.vars.palette.text.primary,
            border: `1px solid ${L.faint}`,
            '&:hover': { backgroundColor: theme.vars.palette.action.hover, borderColor: theme.vars.palette.text.primary },
            ...theme.applyStyles('dark', { borderColor: D.faint }),
          }),
        },
      },
      MuiToggleButton: { styleOverrides: { root: { minHeight: size.touch, textTransform: 'none', fontWeight: 500 } } },
      MuiLink: {
        styleOverrides: {
          // MUI gives a focused link the browser's own ring; the shared ring (global :focus-visible) replaces it.
          root: ({ theme }) => ({
            textUnderlineOffset: `${link.offset}px`,
            textDecorationThickness: `${link.thickness}px`,
            '&.Mui-focusVisible': { outline: `${focus.width}px solid ${theme.vars.palette.primary.main}`, outlineOffset: `${focus.offset}px` },
          }),
        },
      },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiPopover: { styleOverrides: { paper: ({ theme }) => ({ border: `1px solid ${theme.vars.palette.divider}`, borderRadius: shape.lg }) } },
      MuiAlert: {
        variants: STATUS.map(({ severity, key }) => ({
          props: { severity, variant: 'standard' as const },
          style: ({ theme }) => ({
            backgroundColor: L[`${key}-bg` as Key],
            color: L[`${key}-ink` as Key],
            border: `1px solid ${L[`${key}-line` as Key]}`,
            '& .MuiAlert-icon': { color: 'inherit' },
            ...theme.applyStyles('dark', { backgroundColor: D[`${key}-bg` as Key], color: D[`${key}-ink` as Key], borderColor: D[`${key}-line` as Key] }),
          }),
        })),
      },
      MuiTypography: {
        variants: [
          { props: { variant: 'subtitle1' }, style: ({ theme }) => ({ color: L.soft, ...theme.applyStyles('dark', { color: D.soft }) }) },
          { props: { variant: 'overline' }, style: ({ theme }) => ({ color: theme.vars.palette.text.secondary }) },
        ],
      },
    },
  });
}
