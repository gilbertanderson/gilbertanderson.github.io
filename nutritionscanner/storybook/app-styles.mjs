// Pulls Nutrition Scanner's own <style> block out of its index.html, so the stories show the app's real
// buttons and colors without a second copy of the CSS to keep in sync.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const INDEX = fileURLToPath(new URL('../../frontend/public/nutritionscanner/index.html', import.meta.url));

export function appStyles() {
  const id = 'virtual:nutritionscanner-app.css';
  return {
    name: 'nutritionscanner-app-styles',
    resolveId(source) { return source === id ? '\0' + id : null; },
    load(source) {
      if (source !== '\0' + id) return null;
      this.addWatchFile(INDEX);
      const html = readFileSync(INDEX, 'utf8');
      return [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
    },
  };
}
