import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';
import App from '../App';
import { content } from '../content';
import { makeStore } from '../store/store';

describe('guided build', () => {
  it('adds a tour bar that takes the reader to the next chapter', async () => {
    const scrolled = vi.fn();
    Element.prototype.scrollIntoView = scrolled;
    // jsdom has no layout: put the profile on screen and every later chapter far below it.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return { top: this.id === 'top' ? 0 : 9999 } as DOMRect;
    });
    render(
      <Provider store={makeStore()}>
        <App content={content} guided />
      </Provider>,
    );
    const tour = screen.getByRole('navigation', { name: 'Site tour' });
    expect(screen.queryByRole('navigation', { name: 'Story progress' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Next: Work' }));
    expect(tour.textContent).toContain('1/7 · Intro');
    expect(scrolled).toHaveBeenCalled();
    // Keyboard focus moves with the page, so the next Tab starts in that chapter (WCAG 2.4.3).
    expect(document.activeElement).toBe(document.getElementById('work'));
    // Without IntersectionObserver nothing is hidden behind pieces.
    expect(screen.queryByTestId('build-pieces')).toBeNull();
  });
});
