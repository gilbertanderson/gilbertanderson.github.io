import { describe, expect, it } from 'vitest';
import type { Role } from '../client/siteApi';
import { layout } from './Timeline';

const role = (company: string, period: string): Role => ({ company, period, title: 'Engineer' });
const now = new Date(2026, 10, 1);

describe('timeline layout', () => {
  it('puts overlapping roles on separate lanes and reuses free lanes', () => {
    const { spans, lanes } = layout(
      [role('A', 'Jan 2020 – Present'), role('B', 'Mar 2021 – Dec 2021'), role('C', 'Jan 2022 – Dec 2022'), role('D', 'Bad period')],
      now,
    );
    expect(lanes).toBe(2);
    expect(spans.map((s) => [s.role.company, s.lane])).toEqual([['A', 0], ['B', 1], ['C', 1]]);
    expect(spans[0].end).toBe(2026 * 12 + 10 + 1);
  });

  it('keeps room around a short role so its logo dot does not touch the next one', () => {
    const { spans } = layout([role('Long', 'Jan 2020 – Dec 2024'), role('Short', 'Mar 2021 – Apr 2021'), role('Next', 'May 2021 – Dec 2022')], now);
    const lane = Object.fromEntries(spans.map((s) => [s.role.company, s.lane]));
    expect(lane.Short).not.toBe(lane.Next);
  });
});
