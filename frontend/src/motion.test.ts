import { describe, expect, it } from 'vitest';
import { stepAt } from './motion';

describe('stepAt', () => {
  const steps = [
    { top: 45, bottom: 855 },
    { top: 855, bottom: 1665 },
    { top: 1665, bottom: 2475 },
  ];

  it('picks the act whose box contains the middle of the screen', () => {
    expect(stepAt(steps, 450)).toBe(0);
    expect(stepAt(steps, 900)).toBe(1);
    expect(stepAt(steps, 2000)).toBe(2);
  });

  it('picks the nearest act when the middle sits in a gap', () => {
    expect(stepAt([{ top: 800, bottom: 900 }, { top: 1100, bottom: 1200 }], 1000)).toBe(0);
    expect(stepAt([{ top: 800, bottom: 900 }, { top: 1100, bottom: 1200 }], 1050)).toBe(1);
  });

  it('ignores steps that are not mounted yet', () => {
    expect(stepAt([null, { top: 100, bottom: 400 }], 200)).toBe(1);
  });
});
