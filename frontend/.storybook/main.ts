import type { StorybookConfig } from '@storybook/react-vite';

/**
 * Storybook is the single source of truth for the design system: the tokens in
 * src/design/tokens.json and the real components the site ships. Playwright tests every
 * story in light and dark (storybook-tests/).
 */
const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  // Served from gilbertanderson.com/storybook/. The site's public/ folder (resumes, project images)
  // is not copied in: stories link to those files at their site paths instead.
  staticDirs: [],
  viteFinal: async (cfg) => ({ ...cfg, base: './', publicDir: false, build: { ...cfg.build, rollupOptions: { ...cfg.build?.rollupOptions, output: {} } } }),
};
export default config;
