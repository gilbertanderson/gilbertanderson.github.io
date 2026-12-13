import { act, render, screen } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { afterEach, describe, expect, it } from 'vitest';
import type { Role, StoryAct } from '../client/siteApi';
import CareerArc from './CareerArc';

const roles: Role[] = [
  { company: 'Best Buy', period: 'Sep 2009 – Nov 2013', title: 'Agent', sector: 'commercial' },
  { company: 'GE Digital', period: 'Jan 2016 – Aug 2019', title: 'Engineer', sector: 'commercial' },
];

const acts: StoryAct[] = [
  { title: 'Foundations', years: '2009 to 2016', start: 2009, end: 2016, body: 'Started out.', match: ['Best Buy'] },
  { title: 'Engineering', years: '2016 to 2019', start: 2016, end: 2019, body: 'Became an engineer.', match: ['GE Digital'] },
];

const rects = [
  { top: 0, bottom: 700 },
  { top: 700, bottom: 1400 },
];

const original = HTMLElement.prototype.getBoundingClientRect;

function installRects() {
  HTMLElement.prototype.getBoundingClientRect = function () {
    const step = (this as HTMLElement).dataset.step;
    if (step !== undefined && rects[Number(step)]) {
      const box = rects[Number(step)];
      return { top: box.top, bottom: box.bottom, left: 0, right: 100, width: 100, height: box.bottom - box.top, x: 0, y: box.top, toJSON() {} } as DOMRect;
    }
    return original.call(this);
  };
}

afterEach(() => {
  HTMLElement.prototype.getBoundingClientRect = original;
});

describe('CareerArc', () => {
  it('frames the years of the act crossing the middle of the screen', async () => {
    installRects();
    window.innerHeight = 800;
    render(
      <ThemeProvider theme={createTheme()}>
        <CareerArc acts={acts} roles={roles} />
      </ThemeProvider>,
    );
    expect(screen.getByText('2009–2016', { selector: 'p' })).toBeInTheDocument();

    rects[0] = { top: -700, bottom: 0 };
    rects[1] = { top: 0, bottom: 700 };
    await act(async () => {
      window.dispatchEvent(new Event('scroll'));
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    expect(screen.getByText('2016–2019', { selector: 'p' })).toBeInTheDocument();
    expect(screen.queryByText('2009–2016', { selector: 'p' })).not.toBeInTheDocument();
  });
});
