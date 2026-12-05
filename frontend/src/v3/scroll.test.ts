import { describe, expect, it } from 'vitest';
import { smoothstep, tunnelProgress } from './scroll';

describe('v3 scroll mapping', () => {
  it('runs the tunnel from 0 at the top to 1 once the intro has scrolled past', () => {
    expect(tunnelProgress(0, 2600, 800)).toBe(0);
    expect(tunnelProgress(900, 2600, 800)).toBeCloseTo(0.5);
    expect(tunnelProgress(5000, 2600, 800)).toBe(1);
  });

  it('eases smoothly between two points', () => {
    expect(smoothstep(0, 1, -1)).toBe(0);
    expect(smoothstep(0, 1, 0.5)).toBe(0.5);
    expect(smoothstep(0, 1, 2)).toBe(1);
  });
});
