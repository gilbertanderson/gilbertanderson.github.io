/**
 * The falling-blocks background: a wall of four-square pieces that builds up as the visitor scrolls.
 * Everything here is plain data and maths so it can be tested without a browser.
 *
 * The wall is tiled once, deterministically, and in an order where every piece could really have
 * fallen into place: the filled cells always form a skyline (no piece ever hangs over an empty cell),
 * so each piece drops straight down its columns and lands on something.
 */

export const COLS = 10;
export const WALL_ROWS = 16;
/** Rows of empty space above the wall for pieces to fall through. */
export const HEAD_ROWS = 4;
export const ROWS = WALL_ROWS + HEAD_ROWS;

/** A cell is [column, row], row 0 at the bottom. */
export type Cell = readonly [number, number];

export type Piece = {
  /** Cells where the piece comes to rest. */
  cells: Cell[];
  /** Index of the shape in SHAPES (useful for the "next" preview). */
  shape: number;
};

/** The seven four-square shapes, each listed in every distinct rotation. Rows grow upward. */
const BASE: Cell[][] = [
  [[0, 0], [1, 0], [2, 0], [3, 0]], // I
  [[0, 0], [1, 0], [0, 1], [1, 1]], // O
  [[0, 0], [1, 0], [2, 0], [1, 1]], // T
  [[0, 0], [1, 0], [1, 1], [2, 1]], // S
  [[1, 0], [2, 0], [0, 1], [1, 1]], // Z
  [[0, 0], [1, 0], [2, 0], [0, 1]], // L
  [[0, 0], [1, 0], [2, 0], [2, 1]], // J
];

function normalise(cells: Cell[]): Cell[] {
  const minX = Math.min(...cells.map((c) => c[0]));
  const minY = Math.min(...cells.map((c) => c[1]));
  return cells
    .map(([x, y]) => [x - minX, y - minY] as Cell)
    .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

const rotate = (cells: Cell[]): Cell[] => normalise(cells.map(([x, y]) => [y, -x] as Cell));

/** Every rotation of every shape, as [shapeIndex, cells] with cells sorted bottom row first. */
export const ORIENTATIONS: [number, Cell[]][] = BASE.flatMap((base, shape) => {
  const seen = new Set<string>();
  const out: [number, Cell[]][] = [];
  let cur = normalise(base);
  for (let i = 0; i < 4; i++) {
    const key = JSON.stringify(cur);
    if (!seen.has(key)) {
      seen.add(key);
      out.push([shape, cur]);
    }
    cur = rotate(cur);
  }
  return out;
});

/** Small seeded random number generator (mulberry32), so the wall is the same on every visit. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Tiles a COLS x rows wall with pieces. It always fills the lowest, leftmost empty cell next, and only
 * accepts a placement where every square sits on the floor, a filled cell or its own piece, so the
 * order it returns is an order the pieces could have landed in.
 */
export function tileWall(rows = WALL_ROWS, seed = 7): Piece[] {
  const random = rng(seed);
  const filled: boolean[][] = Array.from({ length: rows }, () => Array(COLS).fill(false));
  const placed: Piece[] = [];
  let steps = 0;

  const firstEmpty = (): Cell | null => {
    for (let y = 0; y < rows; y++) for (let x = 0; x < COLS; x++) if (!filled[y][x]) return [x, y];
    return null;
  };

  const solve = (): boolean => {
    if (++steps > 200_000) return false;
    const target = firstEmpty();
    if (!target) return true;
    const options = ORIENTATIONS.map((o) => [o, random()] as const).sort((a, b) => a[1] - b[1]).map(([o]) => o);
    for (const [shape, cells] of options) {
      // Anchor the orientation's first square (bottom row, leftmost) on the target cell.
      const dx = target[0] - cells[0][0];
      const dy = target[1] - cells[0][1];
      const at = cells.map(([x, y]) => [x + dx, y + dy] as Cell);
      const mine = new Set(at.map(([x, y]) => `${x},${y}`));
      const fits = at.every(([x, y]) => x >= 0 && x < COLS && y >= 0 && y < rows && !filled[y][x]);
      const supported = fits && at.every(([x, y]) => y === 0 || filled[y - 1][x] || mine.has(`${x},${y - 1}`));
      if (!supported) continue;
      at.forEach(([x, y]) => (filled[y][x] = true));
      placed.push({ cells: at, shape });
      if (solve()) return true;
      placed.pop();
      at.forEach(([x, y]) => (filled[y][x] = false));
    }
    return false;
  };

  if (!solve()) throw new Error('Could not tile the wall');
  return placed;
}

/** A 4 x 5 pixel letter, top row first, '#' filled. */
const LETTERS: Record<string, string[]> = {
  G: ['.###', '#...', '#.##', '#..#', '.###'],
  A: ['.##.', '#..#', '####', '#..#', '#..#'],
};

/**
 * The monogram the finished wall reveals: "GA" in the top rows of the wall, one column in from the
 * left. Returns a set of "x,y" keys.
 */
export function monogram(rows = WALL_ROWS): Set<string> {
  const out = new Set<string>();
  const top = rows - 2; // one row of wall above the letters
  (['G', 'A'] as const).forEach((letter, i) => {
    const left = 1 + i * 5;
    LETTERS[letter].forEach((line, r) => {
      [...line].forEach((ch, c) => {
        if (ch === '#') out.add(`${left + c},${top - r}`);
      });
    });
  });
  return out;
}

/** How many pieces each chapter drops, by chapter id. Chapters not listed drop none. */
export const SHARE: Record<string, number> = { work: 7, about: 4, numbers: 6, story: 8, experience: 4, tools: 7, contact: 4 };

export type Scheduled = Piece & {
  /** Chapter index (into CHAPTERS) the piece belongs to. */
  chapter: number;
  /** Fraction (0 to 1) of its chapter's scroll range when the piece starts and finishes falling. */
  from: number;
  to: number;
};

/** Hands the pieces out to chapters in landing order, spacing each chapter's pieces evenly through it. */
export function schedule(pieces: Piece[], chapterIds: readonly string[]): Scheduled[] {
  const counts = chapterIds.map((id) => SHARE[id] ?? 0);
  const total = counts.reduce((a, b) => a + b, 0);
  // Scale the shares to the number of pieces, keeping every chapter that has a share at one or more.
  const scaled = counts.map((c) => (c ? Math.max(1, Math.round((c / total) * pieces.length)) : 0));
  let diff = pieces.length - scaled.reduce((a, b) => a + b, 0);
  for (let i = scaled.length - 1; diff !== 0; i = (i - 1 + scaled.length) % scaled.length) {
    if (!scaled[i]) continue;
    const step = diff > 0 ? 1 : -1;
    if (scaled[i] + step >= 1) {
      scaled[i] += step;
      diff -= step;
    }
  }
  const out: Scheduled[] = [];
  let next = 0;
  scaled.forEach((n, chapter) => {
    for (let k = 0; k < n; k++) {
      // Each piece falls through its own slice of the chapter, leaving a little air at both ends.
      const from = 0.05 + (0.85 * k) / n;
      out.push({ ...pieces[next++], chapter, from, to: from + (0.85 / n) * 0.9 });
    }
  });
  return out;
}

/** The row each piece completes, if any: rowsDoneBy[i] lists rows that become full when piece i lands. */
export function rowsCompletedBy(pieces: Piece[]): number[][] {
  const count = new Map<number, number>();
  return pieces.map((p) => {
    const done: number[] = [];
    for (const [, y] of p.cells) {
      const n = (count.get(y) ?? 0) + 1;
      count.set(y, n);
      if (n === COLS) done.push(y);
    }
    return done;
  });
}

export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
