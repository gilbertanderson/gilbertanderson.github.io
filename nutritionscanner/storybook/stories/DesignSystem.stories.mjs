/**
 * The shared design system (gilbertanderson.com/storybook) synced into Nutrition Scanner by design2code.
 * design/theme.css is generated from design-sync/tokens.json; CI fails if it is stale. The app keeps its
 * own green palette; the shared tokens are available as --color-*, --radius-*, --size-* and --motion-*.
 */
export default { title: 'Design system/Shared tokens', parameters: { layout: 'padded' } };

const panel = 'font-family:var(--font-family, system-ui, sans-serif);color:var(--color-text-primary);background:var(--color-background-default);padding:24px;border-radius:var(--radius-lg)';

export const PrimaryButtons = {
  name: 'Primary buttons',
  render: () => `
    <section aria-label="Primary buttons" style="${panel}">
      <h2 style="margin-top:0">Primary action buttons</h2>
      <p>The shared primary button is solid ink at rest and accent blue while the pointer is over it or it has keyboard focus. Hover a button to see it.</p>
      <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center">
        <button type="button" class="ds-primary">Primary action</button>
        <button type="button" class="big" style="width:auto">Scan barcode</button>
        <button type="button">Save diet</button>
        <button type="button" class="secondary">Secondary button</button>
      </div>
    </section>`,
};

const SWATCHES = ['--color-primary-main', '--color-primary-hover', '--color-background-default', '--color-text-primary', '--color-success-main', '--color-error-main', '--color-warning-main', '--color-info-main'];

export const SharedTokens = {
  name: 'Shared tokens',
  render: () => `
    <section aria-label="Shared design tokens" style="${panel}">
      <h2 style="margin-top:0">Shared tokens</h2>
      <ul style="list-style:none;padding:0;display:grid;gap:8px;grid-template-columns:repeat(auto-fill, minmax(220px, 1fr))">
        ${SWATCHES.map((s) => `<li style="display:flex;align-items:center;gap:8px">
          <span aria-hidden="true" style="width:32px;height:32px;border-radius:var(--radius-sm);border:1px solid var(--color-divider);background:var(${s})"></span>
          <code>${s}</code></li>`).join('')}
      </ul>
    </section>`,
};

export const ThemeSwitch = {
  name: 'App theme switch',
  render: () => `
    <div class="view-switch" role="group" aria-label="Theme" style="display:inline-flex;gap:4px">
      <button type="button" data-theme="auto" aria-pressed="true">Auto</button>
      <button type="button" data-theme="light" aria-pressed="false">Light</button>
      <button type="button" data-theme="dark" aria-pressed="false">Dark</button>
    </div>`,
};
