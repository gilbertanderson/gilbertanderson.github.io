import type React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Avatar } from '@/components/atoms/Avatar';
import { Skeleton } from "@/components/atoms/Skeleton";

/**
 * The shared design system (gilbertanderson.com/storybook) synced into this app by design2code.
 * src/design/theme.css and src/design/generated/theme.mui.* are generated from design-sync/tokens.json;
 * CI fails if they are stale. This app keeps its own brand palette; the shared tokens are available as
 * --color-*, --radius-*, --size-* and --motion-* custom properties. Switch light and dark in the toolbar.
 */
const meta: Meta = { title: 'Design system/Shared tokens', parameters: { layout: 'padded' } };
export default meta;

const panel: React.CSSProperties = { fontFamily: 'var(--font-family, Inter, system-ui, sans-serif)', color: 'var(--color-text-primary)', background: 'var(--color-background-default)', padding: 24, borderRadius: 'var(--radius-lg)' };

export const PrimaryButtons: StoryObj = {
  name: 'Primary buttons',
  render: () => (
    <section aria-label="Primary buttons" style={panel}>
      <h2 style={{ marginTop: 0 }}>Primary action buttons</h2>
      <p>The shared primary button is solid ink at rest and accent blue while the pointer is over it or it has keyboard focus. Hover a button to see it.</p>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <button type="button" className="ds-primary">Primary action</button>
        <button type="button" className="btn btn-primary">Share Crops primary button</button>
        <button type="button" className="btn btn-outline">Outline button</button>
      </div>
    </section>
  ),
};

export const SharedTokens: StoryObj = {
  name: 'Shared tokens',
  render: () => {
    const swatches = ['--color-primary-main', '--color-primary-hover', '--color-background-default', '--color-text-primary', '--color-success-main', '--color-error-main', '--color-warning-main', '--color-info-main'];
    return (
      <section aria-label="Shared design tokens" style={panel}>
        <h2 style={{ marginTop: 0 }}>Shared tokens</h2>
        <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
          {swatches.map((s) => (
            <li key={s} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span aria-hidden="true" style={{ width: 32, height: 32, borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-divider)', background: `var(${s})` }} />
              <code>{s}</code>
            </li>
          ))}
        </ul>
      </section>
    );
  },
};

export const AppComponents: StoryObj = {
  name: 'App components',
  render: () => (
    <section aria-label="Share Crops components" style={{ display: 'flex', gap: 16, alignItems: 'center', padding: 24, flexWrap: 'wrap' }}>
      <Avatar name="Gilbert Anderson" />
      <Avatar name="Share Crops" size={56} />
      <div style={{ width: 160 }}><Skeleton /></div>
    </section>
  ),
};
