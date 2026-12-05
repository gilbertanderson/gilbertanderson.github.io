import { useEffect, useMemo } from 'react';
import Box from '@mui/material/Box';
import { useColorScheme } from '@mui/material/styles';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { COLS, ROWS, monogram, rowsCompletedBy, schedule, tileWall } from '../blocks';
import { INV } from '../components/Contact';
import { bandTop, pieceState, readWall, wallLayout } from '../components/wall';
import { CHAPTERS, prefersReducedMotion } from '../motion';

const FOV = 40;

/**
 * The falling blocks as real 3D cubes: the same pieces, in the same spot and on the same scroll
 * timing as the flat wall, seen in perspective. At Contact the "GA" cubes push out of the wall.
 * Decorative only. `onReady` fires once WebGL is up, so the flat pieces can stand down.
 */
export default function Blocks3D({ onReady }: { onReady: () => void }) {
  const { mode, systemMode } = useColorScheme();
  const dark = (mode === 'system' ? systemMode : mode) === 'dark';
  const phone = window.innerWidth < 600;

  return (
    <Box aria-hidden="true" data-testid="blocks-3d" sx={{ position: 'fixed', inset: 0, zIndex: -1, pointerEvents: 'none', '@media print': { display: 'none' } }}>
      <Canvas frameloop="demand" flat dpr={[1, phone ? 1.5 : 2]} gl={{ antialias: true, alpha: true }} camera={{ fov: FOV }} onCreated={onReady} fallback={null}>
        <Cubes dark={dark} />
      </Canvas>
    </Box>
  );
}

/** A unit cube whose faces are shaded by direction (no lights needed), with the front face as its own group. */
function cubeGeometry() {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  // BoxGeometry's faces, in order: right, left, top, bottom, front, back.
  const shades = [0.45, 0.45, 1, 0.3, 0.8, 0.3];
  const colours: number[] = [];
  shades.forEach((s) => {
    for (let v = 0; v < 4; v++) colours.push(s, s, s);
  });
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.groups.forEach((g, i) => (g.materialIndex = i === 4 ? 1 : 0));
  return geometry;
}

const faceMaterial = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });

/** One cube per cell of the wall. World units are CSS pixels on the z = 0 plane. */
function Cubes({ dark }: { dark: boolean }) {
  const { camera, size, invalidate } = useThree();
  const still = prefersReducedMotion();

  const plan = useMemo(() => {
    const pieces = schedule(tileWall(), CHAPTERS.map((c) => c.id));
    return { pieces, rows: rowsCompletedBy(pieces), letters: monogram() };
  }, []);

  const cubes = useMemo(() => {
    const geometry = cubeGeometry();
    const edges = new THREE.EdgesGeometry(geometry);
    return plan.pieces.flatMap((piece) =>
      piece.cells.map(() => {
        const sides = faceMaterial();
        const front = faceMaterial();
        const line = new THREE.LineBasicMaterial({ transparent: true, depthWrite: false });
        const group = new THREE.Group();
        group.add(new THREE.Mesh(geometry, [sides, front]), new THREE.LineSegments(edges, line));
        group.visible = false;
        return { group, sides, front, line };
      }),
    );
  }, [plan]);

  useEffect(() => {
    const update = () => invalidate();
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    window.addEventListener('load', update);
    document.fonts?.ready.then(update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('load', update);
    };
  }, [invalidate, dark]);

  useFrame(() => {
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

    const { phone, cell, left, bottom, textRight } = wallLayout(vw, vh);
    const { progress, active, reveal } = readWall(still);
    const band = bandTop();
    const strength = (dark ? 1.15 : 1) * (phone ? 0.65 : 1);
    const states = plan.pieces.map((piece) => pieceState(piece, progress, active, still));

    // Rows that have just been completed flash.
    const flashing = new Map<number, number>();
    plan.rows.forEach((rows, i) => rows.forEach((row) => states[i].flash > 0 && flashing.set(row, states[i].flash)));

    let k = 0;
    plan.pieces.forEach((piece, i) => {
      const { t, drop, flash } = states[i];
      for (const [x, r] of piece.cells) {
        const cube = cubes[k++];
        const row = r + drop;
        cube.group.visible = t > 0 && row < ROWS + 1 && x < COLS;
        if (!cube.group.visible) continue;

        const px = left + x * cell;
        const py = bottom - (row + 1) * cell;
        const inBand = py + cell / 2 >= band;
        const lit = plan.letters.has(`${x},${r}`) ? reveal : 0;
        // Around the monogram the rest of the wall sinks back, so the letters stand out.
        const dim = lit > 0 ? 0 : reveal;
        const rowFlash = flashing.get(r) ?? 0;
        const boost = 0.25 * flash + 0.2 * rowFlash;

        let front: number;
        let sides: number;
        let line = 0.28 + 0.4 * boost + 0.5 * lit - 0.16 * dim;
        if (inBand) {
          // Capped so text over the board keeps its contrast against the band.
          front = Math.min(0.24, 0.16 + boost + 0.1 * lit - 0.11 * dim);
          sides = Math.min(0.3, 0.26 + boost - 0.14 * dim);
          line = Math.min(0.55, line);
        } else if (px < textRight) {
          // Over the text column: no filled front, just edges and faintly shaded sides.
          front = 0;
          sides = 0.16 + 0.3 * boost + 0.1 * lit - 0.08 * dim;
        } else {
          front = 0.34 + boost + 0.45 * lit - 0.22 * dim;
          sides = 0.55 + boost - 0.3 * dim;
        }

        // On wide screens no Contact text reaches the well, so the letters can be much brighter.
        if (vw >= 1280 && lit > 0) {
          front = Math.max(front, 0.8 * lit);
          sides = Math.max(sides, 0.55 * lit);
          line = Math.max(line, 0.95 * lit);
        }

        const colour = lit > 0 || rowFlash > 0 ? (dark || inBand ? INV.acc : '#0B63CE') : CHAPTERS[piece.chapter].hue;
        for (const [material, opacity] of [[cube.front, front], [cube.sides, sides], [cube.line, line]] as const) {
          material.color.set(colour);
          material.opacity = THREE.MathUtils.clamp(opacity * strength, 0, 1);
        }

        // Falling pieces come in from slightly in front, turning, and settle flush. Letter cubes
        // then push out toward the reader.
        const depth = cell * (0.9 + 1.6 * lit);
        cube.group.scale.set(cell - 2, cell - 2, depth);
        cube.group.position.set(px + cell / 2 - vw / 2, vh / 2 - (py + cell / 2), -cell * 0.9 + depth / 2 + drop * cell * 0.12);
        cube.group.rotation.set(0, drop * 0.09, 0);
      }
    });
  });

  return (
    <>
      {cubes.map((c, k) => (
        <primitive key={k} object={c.group} />
      ))}
    </>
  );
}
