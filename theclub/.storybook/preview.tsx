import type { Preview } from '@storybook/react-vite';
import { useEffect, type ReactNode } from 'react';
import '../src/design/theme.css';
import '../src/styles/global.css';
import './design-system.css';

/** Light and dark come from the toolbar; the shared tokens follow data-theme. */
function Mode({ mode, children }: { mode: string; children: ReactNode }) {
  useEffect(() => { document.documentElement.setAttribute('data-theme', mode); }, [mode]);
  return <>{children}</>;
}

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Color scheme',
      toolbar: { title: 'Theme', items: ['light', 'dark'], dynamicTitle: true },
    },
  },
  initialGlobals: { theme: 'light' },
  decorators: [(Story, ctx) => <Mode mode={ctx.globals.theme ?? 'light'}><Story /></Mode>],
};
export default preview;
