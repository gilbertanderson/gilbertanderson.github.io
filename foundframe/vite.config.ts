import { defineConfig } from 'vite';
import path from 'path';
import react from '@vitejs/plugin-react';

// Served from https://gilbertanderson.com/foundframe/ on GitHub Pages. The
// site's own build copies this output into frontend/dist/foundframe.
// FF_BASE=./ builds a copy that runs from any folder (the shareable preview).
// GitHub Pages can't send headers, so the policy ships as a meta tag. Added at
// build time only, because Vite's dev server injects inline scripts.
const CSP = [
  "default-src 'self'",
  // WebAssembly (no eval) for ONNX Runtime, which runs the diffusion upscaler.
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
].join('; ');

function contentSecurityPolicy() {
  return {
    name: 'content-security-policy',
    apply: 'build' as const,
    transformIndexHtml(html: string) {
      return html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`);
    },
  };
}

export default defineConfig({
  base: process.env.FF_BASE || '/foundframe/',
  plugins: [react(), contentSecurityPolicy()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  worker: { format: 'es' },
  build: {
    outDir: process.env.FF_OUT || 'dist',
    emptyOutDir: true,
  },
});
