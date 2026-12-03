import { useEffect, useMemo, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import { useColorScheme } from '@mui/material/styles';
import { COLS, ORIENTATIONS, ROWS, clamp01, easeOut, monogram, rowsCompletedBy, schedule, tileWall } from '../blocks';
import { CHAPTERS, prefersReducedMotion } from '../motion';
import { mono } from '../theme';
import { WALL_ROWS } from '../blocks';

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

      // Where the reader is: each chapter's progress (0 before it, 1 after it).
      const ranges = measure();
      const y = window.scrollY;
      const progress = ranges.map(({ start, end }) => clamp01((y - start) / (end - start)));
      const active = ranges.reduce((acc, r, i) => (y >= r.start ? i : acc), 0);

      const square = (x: number, row: number, hue: string, fill: number, line: number) => {
        const px = left + x * cell;
        const py = bottom - (row + 1) * cell;
        ctx.globalAlpha = Math.min(1, fill * strength);
        ctx.fillStyle = hue;
        ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
        ctx.globalAlpha = Math.min(1, line * strength);
        ctx.strokeStyle = hue;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 1.5, py + 1.5, cell - 3, cell - 3);
      };

      // The well: a faint open-topped frame.
      ctx.globalAlpha = 0.12 * strength;
      ctx.strokeStyle = dark ? '#FFFFFF' : '#000000';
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
      const accent = dark ? '#6CB2FF' : '#0B63CE';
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
              ctx.fillRect(left, bottom - (row + 1) * cell, wellW, cell);
            }
          }
        }
      });
      ctx.restore();

      // A mission-control style readout above the well, on wider screens only.
      if (!phone && vw >= 900) {
        ctx.globalAlpha = (dark ? 0.62 : 0.55);
        ctx.fillStyle = dark ? '#FFFFFF' : '#000000';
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
      if (frame) cancelAnimationFrame(frame);
    };
  }, [dark, plan]);

  return (
    <Box
      component="canvas"
      ref={canvas}
      aria-hidden="true"
      data-testid="blocks-background"
      sx={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh', zIndex: -1, pointerEvents: 'none', '@media print': { display: 'none' } }}
    />
  );
}

/**
 * The finished wall as a small sign-off in the contact band: every piece in its chapter colour, and
 * the "GA" monogram lighting up once it scrolls into view. Decorative, so hidden from screen readers.
 */
export function FinishedWall({ accent, cell = 9 }: { accent: string; cell?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [lit, setLit] = useState(0);
  const plan = useMemo(() => ({ pieces: schedule(tileWall(), CHAPTER_IDS), letters: monogram() }), []);

  // Light the monogram once the wall is on screen; instantly with reduced motion.
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      setLit(1);
      return;
    }
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (now: number) => {
        const t = clamp01((now - t0) / 1100);
        setLit(easeOut(t));
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = COLS * cell;
    const h = WALL_ROWS * cell;
    el.width = w * dpr;
    el.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (const piece of plan.pieces) {
      for (const [x, r] of piece.cells) {
        const on = plan.letters.has(`${x},${r}`) ? lit : 0;
        const hue = on > 0 ? accent : CHAPTERS[piece.chapter].hue;
        const px = x * cell;
        const py = h - (r + 1) * cell;
        ctx.globalAlpha = 0.14 + 0.86 * on;
        ctx.fillStyle = hue;
        ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
      }
    }
    ctx.globalAlpha = 1;
  }, [accent, cell, lit, plan]);

  return <Box component="canvas" ref={canvas} aria-hidden="true" data-testid="finished-wall" sx={{ display: 'block', width: COLS * cell, height: WALL_ROWS * cell }} />;
}
