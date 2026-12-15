import { describe, expect, it } from 'vitest';
import type { Role } from '../client/siteApi';
import { periodYears, sortRoles, splitEarlier } from './Experience';

const role = (company: string, period: string): Role => ({ company, period, title: 'Engineer', highlights: [], positions: [] });

describe('recruiter view experience helpers', () => {
  it('reads the first and last year, with Present as the far future', () => {
    expect(periodYears('Oct 2016 – Jan 2018')).toEqual([2016, 2018]);
    expect(periodYears('Dec 2026 – Present')[1]).toBeGreaterThan(2100);
  });

  it('puts current roles first, newest start first, then the rest by end date', () => {
    const sorted = sortRoles([
      role('Old', 'Jan 2014 – Apr 2014'),
      role('Studio', 'Jul 2020 – Present'),
      role('CACI', 'Feb 2026 – Present'),
      role('EIS', 'Dec 2026 – Present'),
      role('DTRA', 'Jul 2023 – Jul 2025'),
      role('CJIS', 'Aug 2024 – Jan 2025'),
    ]);
    expect(sorted.map((r) => r.company)).toEqual(['EIS', 'CACI', 'Studio', 'DTRA', 'CJIS', 'Old']);
  });

  it('folds roles that ended before 2017 into the earlier list', () => {
    const { main, earlier } = splitEarlier([role('GE', 'Oct 2016 – Jan 2018'), role('EA', 'Apr 2014 – Apr 2015'), role('Guard', 'Jan 2013 – Jan 2019')]);
    expect(main.map((r) => r.company)).toEqual(['GE', 'Guard']);
    expect(earlier.map((r) => r.company)).toEqual(['EA']);
  });
});
