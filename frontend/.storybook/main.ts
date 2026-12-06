import type { StorybookConfig } from '@storybook/react-vite';

/**
 * Storybook is the single source of truth for the design system: the tokens in
 * src/design/tokens.json and the real components the site ships. Playwright tests every
 * story in light and dark (storybook-tests/).
 */
const config: StorybookConfig = {
  framework: { name: '@storybook/react-vite', options: { builder: { viteConfigPath: '.storybook/vite.config.ts' } } },
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  // Served from gilbertanderson.com/storybook/, so asset paths are relative.
  viteFinal: async (cfg) => ({ ...cfg, base: './' }),
};
export default config;
