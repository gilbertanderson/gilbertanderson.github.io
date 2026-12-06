import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Storybook's own Vite config. publicDir is off so the site's public/ folder (resumes, project
// images) is not copied into /storybook/; stories link to those files at their site paths.
export default defineConfig({ plugins: [react()], publicDir: false });
