import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { describe, expect, it } from 'vitest';
import App from '../App';
import { content } from '../content';
import { makeStore } from '../store/store';
import TunnelIntro from './TunnelIntro';

// Design rule (see src/design/README.md, "Header and intro"): no visible Skip intro button over the
// tunnel. PR 188 added one; Gilbert had it removed. The only skip control is the off-screen keyboard
// link, labelled "Skip to content", which still lands past the intro on #top.
describe('Tunnel intro', () => {
  it('has no Skip intro button', () => {
    render(
      <Provider store={makeStore()}>
        <App content={content} intro={<TunnelIntro name={content.site.name} tagline="Tagline" projectCount={content.projects.length} />} />
      </Provider>,
    );
    expect(screen.queryByRole('button', { name: /skip intro/i })).toBeNull();
    expect(screen.queryByText(/skip intro/i)).toBeNull();
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#top');
  });
});
