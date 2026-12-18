import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FeedbackButton, { createFeedbackIssueUrl } from './FeedbackButton';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('FeedbackButton', () => {
  it('renders an entry point and opens the feedback form', async () => {
    const user = userEvent.setup();
    render(<FeedbackButton />);

    await user.click(screen.getByRole('button', { name: 'Feedback' }));

    expect(screen.getByRole('dialog', { name: 'Share feedback' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Your feedback' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio').filter((radio) => radio.getAttribute('value'))).toHaveLength(5);
  });

  it('lets visitors select a star rating', async () => {
    const user = userEvent.setup();
    render(<FeedbackButton />);
    await user.click(screen.getByRole('button', { name: 'Feedback' }));

    fireEvent.click(screen.getByRole('radio', { name: '4 Stars' }));

    expect(screen.getByRole('radio', { name: '4 Stars' })).toBeChecked();
  });

  it('opens the same form from the navigation menu entry', async () => {
    const user = userEvent.setup();
    function MenuFeedback() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <FeedbackButton variant="menu" onOpen={() => setOpen(true)} />
          <FeedbackButton variant="dialog" open={open} onOpenChange={setOpen} />
        </>
      );
    }
    render(<MenuFeedback />);

    await user.click(screen.getByRole('button', { name: /Feedback/ }));

    expect(screen.getByRole('dialog', { name: 'Share feedback' })).toBeInTheDocument();
  });

  it('accepts a comment', async () => {
    const user = userEvent.setup();
    render(<FeedbackButton />);
    await user.click(screen.getByRole('button', { name: 'Feedback' }));

    await user.type(screen.getByRole('textbox', { name: 'Your feedback' }), 'The site is easy to use.');

    expect(screen.getByRole('textbox', { name: 'Your feedback' })).toHaveValue('The site is easy to use.');
  });

  it('creates a GitHub issue prefill URL with a title and rating/comment body', () => {
    const url = new URL(createFeedbackIssueUrl(5, 'Helpful page & clear layout'));

    expect(url.origin + url.pathname).toBe('https://github.com/gilbertanderson/gilbertanderson.github.io/issues/new');
    expect(url.searchParams.get('title')).toBe('Website feedback');
    expect(url.searchParams.get('body')).toBe('Rating: 5/5\n\nHelpful page & clear layout');
  });

  it('opens the generated issue URL on submit', async () => {
    const user = userEvent.setup();
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    render(<FeedbackButton />);
    await user.click(screen.getByRole('button', { name: 'Feedback' }));
    fireEvent.click(screen.getByRole('radio', { name: '3 Stars' }));
    await user.type(screen.getByRole('textbox', { name: 'Your feedback' }), 'Looks great.');
    await user.click(screen.getByRole('button', { name: 'Submit feedback' }));

    expect(open).toHaveBeenCalledWith(
      'https://github.com/gilbertanderson/gilbertanderson.github.io/issues/new?title=Website+feedback&body=Rating%3A+3%2F5%0A%0ALooks+great.',
      '_blank',
      'noopener,noreferrer',
    );
  });
});
