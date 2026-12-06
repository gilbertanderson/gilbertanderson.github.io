import { useEffect, useMemo, useRef } from 'react';
import Box from '@mui/material/Box';
import { useColorScheme } from '@mui/material/styles';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { COLS, ROWS, monogram, rowsCompletedBy, schedule, tileWall } from '../blocks';
import { INV } from '../components/Contact';
import { LANE_MIN, bandTop, pieceState, readWall, wallLayout } from '../components/wall';
import { CHAPTERS, prefersReducedMotion } from '../motion';

const FOV = 40;
/** The board's resting turn, so one side of every block is in view. */
const TILT = { x: 0.07, y: -0.24 };
/**
 * "GA" sits low in this board (rows 4 to 8), not near the top like the flat wall's, so it is formed
 * by about two thirds of the way down the page and stays clear of the footer.
 */
const LETTER_WALL = 10;
/** How far the pointer can swing the board either side of that. */
const SWING = { x: 0.07, y: 0.16 };

/**
 * The falling blocks as real 3D: glossy rounded cubes in a board with depth, on the same spot and
 * scroll timing as the flat wall. A ghost outline shows where the falling piece will land, the board
 * leans with the pointer, and "GA" forms in white as the pieces that spell it land. Decorative only. `onReady` fires
 * once WebGL is up, so the flat pieces can stand down.
 */
export default function Blocks3D({ onReady }: { onReady: () => void }) {
  const { mode, systemMode } = useColorScheme();
  const dark = (mode === 'system' ? systemMode : mode) === 'dark';
  const phone = window.innerWidth < 600;

  return (
    <Box aria-hidden="true" data-testid="blocks-3d" sx={{ position: 'fixed', inset: 0, zIndex: -1, pointerEvents: 'none', '@media print': { display: 'none' } }}>
      <Canvas frameloop="demand" flat dpr={[1, phone ? 1.5 : 2]} gl={{ antialias: true, alpha: true }} camera={{ fov: FOV }} onCreated={onReady} fallback={null}>
        <hemisphereLight args={['#ffffff', '#404654', 1.9]} />
        <directionalLight position={[-3, 5, 6]} intensity={2.1} />
        <Board dark={dark} />
      </Canvas>
    </Box>
  );
}

/** A square outline on the front of a unit cube. */
function frontSquare(half: number, z: number) {
  const corners = [[-half, -half], [half, -half], [half, half], [-half, half]];
  return new THREE.BufferGeometry().setFromPoints(corners.map(([x, y]) => new THREE.Vector3(x, y, z)));
}

const lineMaterial = () => new THREE.LineBasicMaterial({ transparent: true, depthWrite: false });

/** The board and one cube per cell of the wall. World units are CSS pixels on the z = 0 plane. */
function Board({ dark }: { dark: boolean }) {
  const { camera, size, invalidate } = useThree();
  const still = prefersReducedMotion();
  const board = useRef<THREE.Group>(null);
  const pointer = useRef({ x: 0, y: 0 });

  const plan = useMemo(() => {
    const pieces = schedule(tileWall(), CHAPTERS.map((c) => c.id));
    return { pieces, rows: rowsCompletedBy(pieces), letters: monogram(LETTER_WALL) };
  }, []);

  const cubes = useMemo(() => {
    const geometry = new RoundedBoxGeometry(1, 1, 1, 3, 0.14);
    const square = frontSquare(0.3, 0.505);
    return plan.pieces.flatMap((piece) =>
      piece.cells.map(() => {
        const body = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.32, metalness: 0.12 });
        const line = lineMaterial();
        const group = new THREE.Group();
        group.add(new THREE.Mesh(geometry, body), new THREE.LineLoop(square, line));
        group.visible = false;
        return { group, body, line };
      }),
    );
  }, [plan]);

  // Landing guides for the pieces in the air: never more than a few at once.
  const ghosts = useMemo(() => {
    const square = frontSquare(0.46, 0);
    const material = lineMaterial();
    return { material, loops: Array.from({ length: 16 }, () => new THREE.LineLoop(square, material)) };
  }, []);

  // The board itself: an open box one cell deep, with a faint floor.
  const well = useMemo(() => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const line = lineMaterial();
    const floor = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(box), line);
    const base = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), floor);
    base.rotation.x = -Math.PI / 2;
    return { edges, base, line, floor };
  }, []);

  useEffect(() => {
    const update = () => invalidate();
    const lean = (e: PointerEvent) => {
      pointer.current = { x: (e.clientX / window.innerWidth) * 2 - 1, y: (e.clientY / window.innerHeight) * 2 - 1 };
      invalidate();
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    window.addEventListener('load', update);
    if (!still) window.addEventListener('pointermove', lean, { passive: true });
    document.fonts?.ready.then(update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('load', update);
      window.removeEventListener('pointermove', lean);
    };
  }, [invalidate, dark, still]);

  useFrame((_, delta) => {
    const { width: vw, height: vh } = size;
    const lens = camera as THREE.PerspectiveCamera;
    // Far enough back that one unit at z = 0 is exactly one pixel.
    const distance = vh / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    if (lens.position.z !== distance || lens.far !== distance * 3) {
      lens.position.set(0, 0, distance);
      lens.near = distance / 4;
      lens.far = distance * 3;
      lens.updateProjectionMatrix();
    }

    const { phone, cell, wellW, wellH, left, bottom, top } = wallLayout(vw, vh);
    const { progress, active, reveal } = readWall(still);
    const band = bandTop();
    const strength = phone ? 0.7 : 1;
    const states = plan.pieces.map((piece) => pieceState(piece, progress, active, still));
    const ink = dark || top + wellH / 2 >= band ? '#FFFFFF' : '#1B1D22';

    // The board turns about its own middle, easing toward the pointer.
    const centreX = left + wellW / 2 - vw / 2;
    const centreY = vh / 2 - (top + wellH / 2);
    const g = board.current;
    if (g) {
      const turnX = TILT.x + pointer.current.y * SWING.x;
      const turnY = TILT.y + pointer.current.x * SWING.y;
      const ease = still ? 1 : 1 - Math.exp(-8 * Math.min(delta, 0.05));
      g.rotation.x += (turnX - g.rotation.x) * ease;
      g.rotation.y += (turnY - g.rotation.y) * ease;
      g.position.set(centreX, centreY, 0);
      if (Math.abs(turnX - g.rotation.x) > 0.002 || Math.abs(turnY - g.rotation.y) > 0.002) invalidate();
    }

    const depth = cell * 1.5;
    well.edges.scale.set(wellW, wellH, depth);
    well.edges.position.set(0, 0, -depth / 2);
    well.line.color.set(ink);
    well.line.opacity = 0.14 * strength;
    well.base.scale.set(wellW, depth, 1);
    well.base.position.set(0, -wellH / 2, -depth / 2);
    well.floor.color.set(ink);
    well.floor.opacity = 0.07 * strength;

    // Rows that have just been completed flash.
    const flashing = new Map<number, number>();
    plan.rows.forEach((rows, i) => rows.forEach((row) => states[i].flash > 0 && flashing.set(row, states[i].flash)));

    const localX = (x: number) => (x + 0.5) * cell - wellW / 2;
    const localY = (row: number) => (row + 0.5) * cell - wellH / 2;
    let k = 0;
    let ghost = 0;
    let ghostHue = '';
    plan.pieces.forEach((piece, i) => {
      const { t, drop, flash } = states[i];
      const hue = CHAPTERS[piece.chapter].hue;
      for (const [x, r] of piece.cells) {
        const cube = cubes[k++];
        const row = r + drop;
        cube.group.visible = t > 0 && row < ROWS + 1 && x < COLS;

        if (t > 0 && t < 1 && ghost < ghosts.loops.length) {
          const loop = ghosts.loops[ghost++];
          loop.visible = true;
          loop.scale.set(cell, cell, 1);
          loop.position.set(localX(x), localY(r), 0);
          ghostHue = hue;
        }
        if (!cube.group.visible) continue;

        const py = bottom - (row + 1) * cell;
        const inBand = py + cell / 2 >= band;
        // A letter cube lights up as soon as its piece locks.
        const lit = plan.letters.has(`${x},${r}`) && t >= 1 ? 1 : 0;
        // At Contact the rest of the wall sinks back, so the letters stand out.
        const dim = lit > 0 ? 0 : reveal;
        const rowFlash = flashing.get(r) ?? 0;
        const boost = 0.25 * flash + 0.2 * rowFlash;

        // Wide enough, the text stays out of the board's side, so every column is in full colour.
        // On a phone the board is over the text: tinted glass, so the words stay in front.
        const clear = vw >= LANE_MIN;
        // Kept faint, so text stays at 4.5:1 or better where cubes sit behind it (WCAG 1.4.3).
        let solid = clear ? 0.92 - 0.6 * dim : (dark ? 0.14 : 0.12) + 0.2 * boost + 0.08 * lit - 0.06 * dim;
        let line = clear ? 0.55 - 0.35 * dim : 0.16 + 0.3 * boost - 0.06 * dim;
        if (lit > 0) {
          solid = Math.max(solid, (clear ? 0.95 : 0.2) * lit);
          line = Math.max(line, (clear ? 0.9 : 0.26) * lit);
        }

        // White letters (near-black on the light page) read against every chapter colour.
        const letter = dark || inBand ? '#F4F4F1' : '#16181D';
        const colour = lit > 0 ? letter : rowFlash > 0 ? (dark || inBand ? INV.acc : '#0B63CE') : hue;
        cube.body.color.set(colour);
        cube.body.emissive.set(colour);
        // A glow while it locks, and on the letters.
        cube.body.emissiveIntensity = 0.12 + (lit ? 0.2 : 1.6 * boost);
        cube.body.opacity = THREE.MathUtils.clamp(solid * strength, 0, 1);
        cube.line.color.set('#FFFFFF').lerp(cube.body.color, dark || inBand ? 0.45 : 1);
        cube.line.opacity = THREE.MathUtils.clamp(line * strength, 0, 1);

        // Falling pieces come in turning and settle flush; letter cubes then push toward the reader.
        const reach = cell * (0.92 + 0.9 * lit);
        cube.group.scale.set(cell - 2, cell - 2, reach);
        cube.group.position.set(localX(x), localY(row), -cell * 0.92 + reach / 2 + drop * cell * 0.12);
        cube.group.rotation.set(0, drop * 0.12, 0);
      }
    });
    for (let i = ghost; i < ghosts.loops.length; i++) ghosts.loops[i].visible = false;
    if (ghost) {
      ghosts.material.color.set(ghostHue);
      ghosts.material.opacity = 0.7 * strength;
    }
  });

  return (
    <group ref={board} rotation={[TILT.x, TILT.y, 0]}>
      <primitive object={well.edges} />
      <primitive object={well.base} />
      {ghosts.loops.map((loop, i) => (
        <primitive key={`g${i}`} object={loop} />
      ))}
      {cubes.map((c, k) => (
        <primitive key={k} object={c.group} />
      ))}
    </group>
  );
}
