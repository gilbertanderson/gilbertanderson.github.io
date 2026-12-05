import { useEffect, useMemo, useRef } from 'react';
import Box from '@mui/material/Box';
import { useColorScheme } from '@mui/material/styles';
import { COLS, ORIENTATIONS, ROWS, clamp01, easeOut, monogram, rowsCompletedBy, schedule, tileWall } from '../blocks';
import { CHAPTERS, prefersReducedMotion } from '../motion';
import { mono } from '../theme';
import { INV } from './Contact';

const CHAPTER_IDS = CHAPTERS.map((c) => c.id);
const CONTACT = CHAPTER_IDS.indexOf('contact');
/** How much of a chapter's scroll a lock or row flash lasts for. */
const FLASH = 0.06;

/** Chapter scroll ranges in page pixels: a chapter starts when its top passes 40% down the screen. */
function measure(): { start: number; end: number }[] {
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

/**
 * Decorative background: four-square blocks fall into a well as you scroll and build a wall, a
 * chapter at a time, each chapter in its own colour. Rows flash as they complete, and at Contact the
 * finished wall shows a "GA" monogram. Scrolling back lifts the pieces out again. With reduced motion
 * nothing falls: the wall simply shows every chapter read so far.
 */
export default function BlocksBackground() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { mode, systemMode } = useColorScheme();
  const dark = (mode === 'system' ? systemMode : mode) === 'dark';

  const plan = useMemo(() => {
    const pieces = schedule(tileWall(), CHAPTER_IDS);
    return { pieces, rows: rowsCompletedBy(pieces), letters: monogram() };
  }, []);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const still = prefersReducedMotion();
    let frame = 0;

    const draw = () => {
      frame = 0;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (el.width !== Math.round(vw * dpr) || el.height !== Math.round(vh * dpr)) {
        el.width = Math.round(vw * dpr);
        el.height = Math.round(vh * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      const phone = vw < 600;
      const cell = Math.floor(phone ? Math.min(vw * 0.04, (vh * 0.7) / ROWS) : Math.min((vh * 0.8) / ROWS, 30));
      const wellW = cell * COLS;
      const wellH = cell * ROWS;
      const left = phone ? vw - wellW - 6 : vw - wellW - Math.max(24, vw * 0.04);
      const bottom = vh - (phone ? 16 : Math.max(24, vh * 0.07));
      const top = bottom - wellH;
      const strength = (dark ? 1.25 : 1) * (phone ? 0.65 : 1);
      // Right edge of the text column (Wrap: 1240px max, 32px side padding on desktop, 20px on phones).
      // Blocks over it are drawn as outlines only, so they never sit as filled shapes behind text.
      const column = Math.min(vw, 1240);
      const textRight = (vw - column) / 2 + column - (phone ? 20 : 32);

      // Where the reader is: each chapter's progress (0 before it, 1 after it).
      const ranges = measure();
      const y = window.scrollY;
      const progress = ranges.map(({ start, end }) => clamp01((y - start) / (end - start)));
      const active = ranges.reduce((acc, r, i) => (y >= r.start ? i : acc), 0);

      // The dark bands at the bottom are half see-through: paint their solid colour here, under them,
      // so they stay as dark as before while the blocks show through. Blocks inside a band are drawn
      // stronger, since the band covers half of what is drawn under it.
      let bandTop = Infinity;
      ctx.globalAlpha = 1;
      ctx.fillStyle = dark ? INV.bgDark : INV.bg;
      document.querySelectorAll<HTMLElement>('[data-blocks-band]').forEach((band) => {
        const r = band.getBoundingClientRect();
        if (r.bottom <= 0 || r.top >= vh) return;
        ctx.fillRect(0, r.top, vw, r.height);
        bandTop = Math.min(bandTop, r.top);
      });
      const inBand = (py: number) => py + cell / 2 >= bandTop;
      document.documentElement.dataset.blocksBands = 'on';

      const square = (x: number, row: number, hue: string, fill: number, line: number) => {
        const px = left + x * cell;
        const py = bottom - (row + 1) * cell;
        if (!inBand(py) && px < textRight) fill = 0;
        if (inBand(py)) {
          // Capped so text over the board keeps its contrast (checked against the band's grey text).
          fill = Math.min(0.24, fill * 3 + 0.08);
          line = Math.min(0.3, line * 2 + 0.1);
        }
        ctx.globalAlpha = Math.min(1, fill * strength);
        ctx.fillStyle = hue;
        ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
        ctx.globalAlpha = Math.min(1, line * strength);
        ctx.strokeStyle = hue;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 1.5, py + 1.5, cell - 3, cell - 3);
      };

      // The well: a faint open-topped frame.
      ctx.globalAlpha = (inBand(bottom - cell) ? 0.18 : 0.12) * strength;
      ctx.strokeStyle = dark || inBand(bottom - cell) ? '#FFFFFF' : '#000000';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left - 0.5, top);
      ctx.lineTo(left - 0.5, bottom + 0.5);
      ctx.lineTo(left + wellW + 0.5, bottom + 0.5);
      ctx.lineTo(left + wellW + 0.5, top);
      ctx.stroke();

      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top - cell * 2, wellW, wellH + cell * 2);
      ctx.clip();

      const reveal = still ? (active >= CONTACT ? 1 : 0) : clamp01((progress[CONTACT] - 0.15) / 0.5);
      const accent = dark || inBand(bottom - cell * 6) ? INV.acc : '#0B63CE';
      let rowsDone = 0;
      let next: (typeof plan.pieces)[number] | undefined;

      plan.pieces.forEach((piece, i) => {
        const p = progress[piece.chapter];
        const t = still ? (piece.chapter <= active ? 1 : 0) : clamp01((p - piece.from) / (piece.to - piece.from));
        if (t <= 0) {
          next ??= piece;
          return;
        }
        const hue = CHAPTERS[piece.chapter].hue;
        const lowest = Math.min(...piece.cells.map(([, r]) => r));
        const drop = (1 - easeOut(t)) * (ROWS + 1 - lowest);
        const flash = still || t < 1 ? 0 : 1 - clamp01((p - piece.to) / FLASH);
        for (const [x, r] of piece.cells) {
          const lit = plan.letters.has(`${x},${r}`) ? reveal : 0;
          square(x, r + drop, lit > 0 ? accent : hue, 0.07 + 0.2 * flash + 0.25 * lit, 0.2 + 0.35 * flash + 0.35 * lit);
        }
        if (t >= 1) {
          for (const row of plan.rows[i]) {
            rowsDone++;
            if (flash > 0) {
              ctx.globalAlpha = 0.22 * flash * strength;
              ctx.fillStyle = accent;
              // Like the blocks, the flash stays off the text column unless it is inside a dark band.
              const rowTop = bottom - (row + 1) * cell;
              const from = inBand(rowTop) ? left : Math.max(left, textRight);
              if (from < left + wellW) ctx.fillRect(from, rowTop, left + wellW - from, cell);
            }
          }
        }
      });
      ctx.restore();

      // A mission-control style readout above the well, on wider screens only.
      if (!phone && vw >= 900) {
        ctx.globalAlpha = (dark ? 0.62 : 0.55);
        ctx.fillStyle = dark || inBand(top - cell * 2 - 30) ? '#FFFFFF' : '#000000';
        ctx.font = `500 11px ${mono}`;
        ctx.textBaseline = 'bottom';
        const chapter = CHAPTERS[active];
        ctx.fillText(`CH ${String(active + 1).padStart(2, '0')} · ${chapter.label.toUpperCase()}`, left, top - cell * 2 - 18);
        ctx.fillText(`ROWS ${String(rowsDone).padStart(2, '0')}/${ROWS - 4}`, left, top - cell * 2 - 4);
        if (next) {
          const shape = ORIENTATIONS.find(([s]) => s === next!.shape)![1];
          const mini = 6;
          const nx = left + wellW - mini * 4 - 4;
          ctx.fillText('NEXT', nx - 36, top - cell * 2 - 4);
          ctx.fillStyle = CHAPTERS[next.chapter].hue;
          ctx.globalAlpha = 0.5 * strength;
          for (const [x, r] of shape) ctx.fillRect(nx + x * mini, top - cell * 2 - 6 - (r + 1) * mini, mini - 1, mini - 1);
        }
      }
      ctx.globalAlpha = 1;
    };

    const request = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    draw();
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    // Fonts and images change the page height after the first paint; redraw when they settle.
    document.fonts?.ready.then(request);
    window.addEventListener('load', request);
    return () => {
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
      window.removeEventListener('load', request);
      delete document.documentElement.dataset.blocksBands;
      if (frame) cancelAnimationFrame(frame);
    };
  }, [dark, plan]);

  return (
    <Box
      component="canvas"
      ref={canvas}
      aria-hidden="true"
      data-testid="blocks-background"
      sx={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh', '@supports (height: 100dvh)': { height: '100dvh' }, zIndex: -1, pointerEvents: 'none', '@media print': { display: 'none' } }}
    />
  );
}

