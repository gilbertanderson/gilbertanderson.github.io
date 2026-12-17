import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { CHAPTERS } from '../motion';
import { tourStops } from './TourGuide';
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
    expect(tour.textContent).toContain('1/9 · Intro');
    expect(scrolled).toHaveBeenCalled();
    // Keyboard focus moves with the page, so the next Tab starts in that chapter (WCAG 2.4.3).
    expect(document.activeElement).toBe(document.getElementById('work'));
    // Without IntersectionObserver nothing is hidden behind pieces.
    expect(screen.queryByTestId('build-pieces')).toBeNull();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  function renderHome() {
    Element.prototype.scrollIntoView = vi.fn();
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return { top: this.id === 'top' ? 0 : 9999 } as DOMRect;
    });
    render(
      <Provider store={makeStore()}>
        <App content={content} guided />
      </Provider>,
    );
    return screen.getByRole('navigation', { name: 'Site tour' });
  }

  it('stops at Featured work, between Work and About, and every stop is on the home page', () => {
    renderHome();
    const ids = tourStops().map((s) => s.id);
    // Every chapter is a stop, and Featured work (inside the Work chapter) gets one of its own.
    expect(ids).toEqual(CHAPTERS.flatMap((c) => (c.id === 'work' ? ['work', 'featured'] : [c.id])));
    for (const id of ids) expect(document.getElementById(id), `#${id} on the home page`).not.toBeNull();
    expect(document.getElementById('work')!.contains(document.getElementById('featured'))).toBe(true);
  });

  it('stays on screen while its own button scrolls the page, and comes back when the reader stops', () => {
    vi.useFakeTimers();
    const tour = renderHome();
    const scrollTo = (y: number) => {
      Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
      fireEvent.scroll(window);
    };
    // Start the tour: the smooth scroll it starts runs downward, which used to hide the bar for good
    // on a phone (Gilbert, Dec 16 2026).
    fireEvent.click(screen.getByRole('button', { name: 'Next: Work' }));
    for (const y of [200, 600, 1000]) scrollTo(y);
    expect(getComputedStyle(tour).visibility).toBe('visible');
    // Reading down by hand: it steps aside while the finger moves the page...
    fireEvent.touchMove(window);
    for (const y of [1400, 1800]) scrollTo(y);
    expect(getComputedStyle(tour).visibility).toBe('hidden');
    // ...and returns as soon as the reader stops scrolling.
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(getComputedStyle(tour).visibility).toBe('visible');
  });

  it('jumps straight to the projects when Start the tour is pressed in the intro (interviewer feedback, Dec 17 2026)', async () => {
    const scrolled = vi.fn();
    Element.prototype.scrollIntoView = scrolled;
    // The profile is still far below the screen, so the 3D intro fills it.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => ({ top: 9999 }) as DOMRect);
    render(
      <Provider store={makeStore()}>
        <App content={content} guided />
      </Provider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Start the tour' }));
    expect(scrolled).toHaveBeenCalledTimes(1);
    expect(scrolled.mock.contexts[0]).toBe(document.getElementById('work'));
    expect(window.location.hash).toBe('#work');
  });
});
