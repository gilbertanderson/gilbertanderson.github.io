import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Project } from '../client/siteApi';
import Projects from './Projects';

describe('featured project layout', () => {
  it('switches featured work between grid and list layouts', async () => {
    const user = userEvent.setup();
    const featured = {
      title: 'Featured project',
      kind: 'Web',
      category: 'development',
      description: 'A featured project.',
      featured: true,
    } as Project;

    render(<Projects projects={[featured]} />);
    const featuredItems = screen.getByRole('heading', { name: 'Featured work' }).parentElement?.querySelector('ul');
    expect(featuredItems).toHaveAttribute('data-layout', 'grid');

    await user.click(screen.getByRole('button', { name: 'List' }));

    expect(featuredItems).toHaveAttribute('data-layout', 'list');
  });
});
