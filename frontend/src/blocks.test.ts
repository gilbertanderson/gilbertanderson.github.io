import { describe, expect, it } from 'vitest';
import { COLS, WALL_ROWS, monogram, rowsCompletedBy, schedule, tileWall } from './blocks';
import { CHAPTERS } from './motion';

const ids = CHAPTERS.map((c) => c.id);

describe('the blocks wall', () => {
  const pieces = tileWall();

  it('fills the wall exactly, four squares per piece, no overlaps', () => {
    const seen = new Set<string>();
    for (const p of pieces) {
      expect(p.cells).toHaveLength(4);
      for (const [x, y] of p.cells) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThan(COLS);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThan(WALL_ROWS);
        const key = `${x},${y}`;
        expect(seen.has(key)).toBe(false);
        seen.add(key);
      }
    }
    expect(seen.size).toBe(COLS * WALL_ROWS);
  });

  it('lands every piece on something, in order, with nothing above it in the way', () => {
    const filled = new Set<string>();
    for (const p of pieces) {
      const mine = new Set(p.cells.map(([x, y]) => `${x},${y}`));
      for (const [x, y] of p.cells) {
        // Resting on the floor, an earlier piece or itself.
        expect(y === 0 || filled.has(`${x},${y - 1}`) || mine.has(`${x},${y - 1}`)).toBe(true);
        // Nothing already above it in its column, so it could fall straight down.
        for (let up = y + 1; up < WALL_ROWS; up++) expect(filled.has(`${x},${up}`)).toBe(false);
      }
      p.cells.forEach(([x, y]) => filled.add(`${x},${y}`));
    }
  });

  it('is the same on every visit', () => {
    expect(tileWall()).toEqual(pieces);
  });

  it('completes every row exactly once', () => {
    const rows = rowsCompletedBy(pieces).flat().sort((a, b) => a - b);
    expect(rows).toEqual(Array.from({ length: WALL_ROWS }, (_, i) => i));
  });

  it('spells the monogram inside the wall', () => {
    const cells = monogram();
    expect(cells.size).toBeGreaterThan(20);
    for (const key of cells) {
      const [x, y] = key.split(',').map(Number);
      expect(x).toBeLessThan(COLS);
      expect(y).toBeLessThan(WALL_ROWS);
    }
  });

  it('gives every piece to a chapter, in landing order, inside its chapter', () => {
    const plan = schedule(pieces, ids);
    expect(plan).toHaveLength(pieces.length);
    expect(plan.map((p) => p.cells)).toEqual(pieces.map((p) => p.cells));
    for (let i = 1; i < plan.length; i++) {
      const a = plan[i - 1];
      const b = plan[i];
      expect(b.chapter > a.chapter || (b.chapter === a.chapter && b.from >= a.to)).toBe(true);
    }
    for (const p of plan) {
      expect(p.from).toBeGreaterThanOrEqual(0);
      expect(p.to).toBeLessThanOrEqual(1);
    }
    // The intro drops nothing: the wall starts empty.
    expect(plan.some((p) => p.chapter === ids.indexOf('top'))).toBe(false);
  });
});
