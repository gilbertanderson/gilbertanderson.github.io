import type { StorybookConfig } from '@storybook/react-vite';

// This app's Storybook. It shows the app's own components next to the shared design system
// tokens, which design-sync/sync.mjs generates from design-sync/tokens.json with design2code.
const config: StorybookConfig = {
  framework: { name: '@storybook/react-vite', options: {} },
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  viteFinal: async (cfg) => ({ ...cfg, base: './' }),
};
export default config;
