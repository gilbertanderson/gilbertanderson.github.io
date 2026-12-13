import '../public/design/theme.css';
import type { Preview } from '@storybook/react-vite';
import { useEffect, type ReactNode } from 'react';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider, useColorScheme } from '@mui/material/styles';
import { makeTheme } from '../src/theme';

const theme = makeTheme();

/** Follows the toolbar's Theme choice, the way the site follows the visitor's choice. */
function Mode({ mode, children }: { mode: 'light' | 'dark'; children: ReactNode }) {
  const { setMode } = useColorScheme();
  useEffect(() => setMode(mode), [mode, setMode]);
  return <>{children}</>;
}

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Color scheme',
      toolbar: { title: 'Theme', icon: 'mirror', items: ['light', 'dark'], dynamicTitle: true },
    },
  },
  initialGlobals: { theme: 'light' },
  parameters: { layout: 'padded', controls: { expanded: true } },
  decorators: [
    (Story, ctx) => {
      const mode = ctx.globals.theme === 'dark' ? 'dark' : 'light';
      return (
        <ThemeProvider theme={theme} defaultMode={mode} modeStorageKey="sb-mode" colorSchemeStorageKey="sb-scheme">
          <CssBaseline />
          <Mode mode={mode}>
            <Story />
          </Mode>
        </ThemeProvider>
      );
    },
  ],
};
export default preview;
