/**
 * Where the falling-blocks wall sits and how far along it is. Shared by the flat canvas
 * (BlocksBackground) and the /v3/ preview's 3D cubes, so both put every piece in the same place.
 */
import { COLS, ROWS, clamp01, easeOut, type Scheduled } from '../blocks';
import { CHAPTERS } from '../motion';

const CHAPTER_IDS = CHAPTERS.map((c) => c.id);
const CONTACT = CHAPTER_IDS.indexOf('contact');
/** How much of a chapter's scroll a lock or row flash lasts for. */
const FLASH = 0.06;

/** Chapter scroll ranges in page pixels: a chapter starts when its top passes 40% down the screen. */
function chapterRanges(): { start: number; end: number }[] {
  const vh = window.innerHeight;
  const max = Math.max(1, document.documentElement.scrollHeight - vh);
  const starts = CHAPTER_IDS.map((id) => {
    const el = document.getElementById(id);
    return el ? el.getBoundingClientRect().top + window.scrollY - vh * 0.4 : Infinity;
  });
  return starts.map((s, i) => {
    const next = starts.slice(i + 1).find(Number.isFinite) ?? max;
    // A short last chapter may never reach the line; squeeze it into the last screen of scrolling.
    const start = Math.min(s, max - vh * 0.5);
    const end = Math.max(start + 1, Math.min(next, max));
    return { start, end };
  });
}

/** Where the reader is: each chapter's progress (0 before it, 1 after it), and the active chapter. */
export function readWall(still: boolean) {
  const ranges = chapterRanges();
  const y = window.scrollY;
  const progress = ranges.map(({ start, end }) => clamp01((y - start) / (end - start)));
  const active = ranges.reduce((acc, r, i) => (y >= r.start ? i : acc), 0);
  // How far the "GA" monogram has been revealed.
  const reveal = still ? (active >= CONTACT ? 1 : 0) : clamp01((progress[CONTACT] - 0.15) / 0.5);
  return { progress, active, reveal };
}

/** How far one piece has fallen: t from 0 to 1, rows still to drop, and the flash after it locks. */
export function pieceState(piece: Scheduled, progress: number[], active: number, still: boolean) {
  const p = progress[piece.chapter];
  const t = still ? (piece.chapter <= active ? 1 : 0) : clamp01((p - piece.from) / (piece.to - piece.from));
  const lowest = Math.min(...piece.cells.map(([, r]) => r));
  const drop = (1 - easeOut(t)) * (ROWS + 1 - lowest);
  const flash = still || t < 1 ? 0 : 1 - clamp01((p - piece.to) / FLASH);
  return { t, drop, flash };
}

/** From this width up, /v3/ keeps its text out of the board's side of the screen. */
export const LANE_MIN = 760;
/** The width that takes: the well (wallLayout's sizes, in CSS), its right margin and a gap. */
export const BOARD_LANE = `calc(min(4vh, 30px) * ${COLS} + max(24px, 4vw) + 16px)`;

/** The well's size and position on screen, in CSS pixels. */
export function wallLayout(vw: number, vh: number) {
  const phone = vw < 600;
  const cell = Math.floor(phone ? Math.min(vw * 0.04, (vh * 0.7) / ROWS) : Math.min((vh * 0.8) / ROWS, 30));
  const wellW = cell * COLS;
  const wellH = cell * ROWS;
  const left = phone ? vw - wellW - 6 : vw - wellW - Math.max(24, vw * 0.04);
  const bottom = vh - (phone ? 16 : Math.max(24, vh * 0.07));
  // Right edge of the text column (Wrap: 1240px max, 32px side padding on desktop, 20px on phones).
  const column = Math.min(vw, 1240);
  const textRight = (vw - column) / 2 + column - (phone ? 20 : 32);
  return { phone, cell, wellW, wellH, left, bottom, top: bottom - wellH, textRight };
}

/** The top of the first dark band on screen (Infinity when none is). */
export function bandTop(): number {
  let top = Infinity;
  document.querySelectorAll<HTMLElement>('[data-blocks-band]').forEach((band) => {
    const r = band.getBoundingClientRect();
    if (r.bottom > 0 && r.top < window.innerHeight) top = Math.min(top, r.top);
  });
  return top;
}
