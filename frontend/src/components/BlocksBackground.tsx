import { useEffect, useMemo, useRef } from 'react';
import Box from '@mui/material/Box';
import { useColorScheme } from '@mui/material/styles';
import { ORIENTATIONS, ROWS, monogram, rowsCompletedBy, schedule, tileWall } from '../blocks';
import { CHAPTERS, prefersReducedMotion } from '../motion';
import { colors } from '../design/tokens';
import { mono } from '../theme';
import { INV } from './Contact';
import { pieceState, readWall, wallLayout } from './wall';

const CHAPTER_IDS = CHAPTERS.map((c) => c.id);

/**
 * Decorative background: four-square blocks fall into a well as you scroll and build a wall, a
 * chapter at a time, each chapter in its own colour. Rows flash as they complete, and at Contact the
 * finished wall shows a "GA" monogram. Scrolling back lifts the pieces out again. With reduced motion
 * nothing falls: the wall simply shows every chapter read so far.
 *
 * With `pieces` off, only the dark bands and the readout are drawn: the 3D layer draws the well
 * and the pieces on top.
 */
export default function BlocksBackground({ pieces: showPieces = true }: { pieces?: boolean }) {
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

      const { phone, cell, wellW, wellH, left, bottom, top, textRight } = wallLayout(vw, vh);
      const strength = (dark ? 1.25 : 1) * (phone ? 0.65 : 1);
      // Blocks over the text column are drawn as outlines only, so they never sit as filled shapes
      // behind text.
      const { progress, active, reveal } = readWall(still);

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
        if (!showPieces) return;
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
      if (showPieces) {
        ctx.beginPath();
        ctx.moveTo(left - 0.5, top);
        ctx.lineTo(left - 0.5, bottom + 0.5);
        ctx.lineTo(left + wellW + 0.5, bottom + 0.5);
        ctx.lineTo(left + wellW + 0.5, top);
        ctx.stroke();
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top - cell * 2, wellW, wellH + cell * 2);
      ctx.clip();

      const accent = dark || inBand(bottom - cell * 6) ? INV.acc : colors.light.accent;
      let rowsDone = 0;
      let next: (typeof plan.pieces)[number] | undefined;

      plan.pieces.forEach((piece, i) => {
        const { t, drop, flash } = pieceState(piece, progress, active, still);
        if (t <= 0) {
          next ??= piece;
          return;
        }
        const hue = CHAPTERS[piece.chapter].hue;
        for (const [x, r] of piece.cells) {
          const lit = plan.letters.has(`${x},${r}`) ? reveal : 0;
          square(x, r + drop, lit > 0 ? accent : hue, 0.07 + 0.2 * flash + 0.25 * lit, 0.2 + 0.35 * flash + 0.35 * lit);
        }
        if (t >= 1) {
          for (const row of plan.rows[i]) {
            rowsDone++;
            if (flash > 0 && showPieces) {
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
        // Numbered like the chapter headings and the menu: the intro is 00, Projects is chapter 01.
        ctx.fillText(`CH ${String(active).padStart(2, '0')} · ${chapter.label.toUpperCase()}`, left, top - cell * 2 - 18);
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
  }, [dark, plan, showPieces]);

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

