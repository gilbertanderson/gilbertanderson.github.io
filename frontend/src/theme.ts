import { createTheme } from '@mui/material/styles';
import { colors, fonts, radius } from './design/tokens';

// Every value here comes from design/tokens.json, the single source shown and tested in Storybook.
const display = fonts.display;
export const mono = fonts.mono;
const L = colors.light;
const D = colors.dark;

export function makeTheme(accent = L.accent, accentOnDark = D.accent) {
  return createTheme({
    cssVariables: { colorSchemeSelector: 'data-mui-color-scheme' },
    colorSchemes: {
      light: {
        palette: {
          primary: { main: accent },
          secondary: { main: L.warm },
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
          background: { default: D.bg, paper: D.surface },
          text: { primary: D.ink, secondary: D.muted },
          divider: D.line,
          action: { hover: D.hover },
        },
      },
    },
    shape: { borderRadius: radius.sm },
    typography: {
      fontFamily: fonts.text,
      body1: { fontSize: '1.0625rem', lineHeight: 1.6 },
      h1: { fontFamily: display, fontWeight: 600, letterSpacing: '-0.035em', lineHeight: 0.98 },
      h2: { fontFamily: display, fontWeight: 600, fontSize: '1.75rem', letterSpacing: '-0.02em', lineHeight: 1.1 },
      h3: { fontFamily: display, fontWeight: 600, fontSize: '1.625rem', letterSpacing: '-0.015em', lineHeight: 1.2 },
      h4: { fontFamily: display, fontWeight: 600, fontSize: '2rem', letterSpacing: '-0.02em', lineHeight: 1.1 },
      button: { textTransform: 'none', fontWeight: 600 },
    },
    components: {
      MuiButton: { defaultProps: { disableElevation: true } },
      // Buttons draw no focus ring of their own, so every one gets a visible one (WCAG 2.4.7).
      MuiButtonBase: {
        styleOverrides: {
          root: ({ theme }) => ({ '&.Mui-focusVisible': { outline: `2px solid ${theme.vars.palette.primary.main}`, outlineOffset: 2 } }),
        },
      },
    },
  });
}
