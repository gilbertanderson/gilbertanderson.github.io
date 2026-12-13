import { appStyles } from '../app-styles.mjs';

// Nutrition Scanner's Storybook (static HTML app). It shows the app's own buttons next to the shared
// design system tokens, which design-sync/sync.mjs generates with design2code into
// frontend/public/nutritionscanner/design/theme.css.
/** @type {import('@storybook/html-vite').StorybookConfig} */
const config = {
  framework: { name: '@storybook/html-vite', options: {} },
  stories: ['../stories/**/*.stories.mjs'],
  viteFinal: async (cfg) => ({ ...cfg, base: './', plugins: [...(cfg.plugins ?? []), appStyles()] }),
};
export default config;
