import { Suspense, useEffect, useMemo, useRef } from 'react';
import Box from '@mui/material/Box';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { COLS, WALL_ROWS, monogram } from '../blocks';
import { CHAPTERS, prefersReducedMotion } from '../motion';
import { measureScroll, scrollState, smoothstep } from './scroll';

/** Downsized project screenshots that tile the tunnel walls (all under frontend/public/projects). */
const TUNNEL_IMAGES = [
  'firstpass', 'foundframe', 'theclub', 'sharecrops', 'nutritionscanner', 'sightline-xr',
  'reignpropertyholdings', 'restful-api', 'terminal-guidance', 'disaster-drive', 'stormers-mvp',
].map((name) => `/projects/${name}-800.webp`);

const BACKDROP = new THREE.Color('#050608');
const ACCENT = new THREE.Color('#6CB2FF');

/**
 * The /v3/ preview's 3D layer: a tunnel of project screenshots you fly through at the top, then a
 * "GA" monogram made of blocks that turns, bursts and recolours with each chapter. Decorative only:
 * it sits behind the page, ignores the pointer and is hidden from screen readers.
 */
export default function Scene3D() {
  const phone = typeof window !== 'undefined' && window.innerWidth < 600;
  const still = prefersReducedMotion();

  useEffect(() => {
    // Lets the intro drop its solid fallback background once WebGL is drawing behind it.
    document.documentElement.dataset.v3Gl = 'on';
    return () => {
      delete document.documentElement.dataset.v3Gl;
    };
  }, []);

  return (
    <Box aria-hidden="true" data-testid="scene-3d" sx={{ position: 'fixed', inset: 0, zIndex: -1, pointerEvents: 'none', '@media print': { display: 'none' } }}>
      <Canvas
        frameloop="demand"
        dpr={[1, phone ? 1.5 : 2]}
        gl={{ antialias: !phone, alpha: true, powerPreference: 'high-performance' }}
        camera={{ fov: phone ? FOV_PHONE : FOV, near: 0.1, far: 120, position: [0, 0, 0] }}
        fallback={null}
      >
        <ScrollDriver />
        <fog attach="fog" args={[BACKDROP, 3, 34]} />
        <ambientLight intensity={1.1} />
        <directionalLight position={[4, 6, 3]} intensity={1.6} />
        <Suspense fallback={null}>
          <Tunnel rings={phone ? 10 : 14} radius={phone ? 3.4 : 6} still={still} />
        </Suspense>
        <Monogram phone={phone} still={still} />
      </Canvas>
    </Box>
  );
}

/** Redraws only when the page scrolls or resizes (the canvas is on demand, not a 60 fps loop). */
function ScrollDriver() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const update = () => {
      measureScroll();
      invalidate();
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    window.addEventListener('load', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('load', update);
    };
  }, [invalidate]);
  return null;
}

const SIDES = 10;
const FOV = 60;
/** Portrait screens are narrow, so phones get a wider lens and a narrower tunnel to keep the walls in view. */
const FOV_PHONE = 78;

function Tunnel({ rings, radius, still }: { rings: number; radius: number; still: boolean }) {
  const textures = useTexture(TUNNEL_IMAGES);
  const group = useRef<THREE.Group>(null);
  const { gl, camera, invalidate } = useThree();
  const tile = useMemo(() => {
    const w = ((2 * Math.PI * radius) / SIDES) * 0.92;
    return { w, h: w * 0.62, gap: w * 0.62 * 1.1 };
  }, [radius]);
  const length = rings * tile.gap;
  const plane = useMemo(() => new THREE.PlaneGeometry(tile.w, tile.h), [tile]);

  useEffect(() => {
    textures.forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
    });
    invalidate();
  }, [textures, invalidate]);

  const tiles = useMemo(() => {
    const out: { pos: THREE.Vector3; quat: THREE.Quaternion; img: number }[] = [];
    const forward = new THREE.Vector3(0, 0, -1);
    for (let r = 0; r < rings; r++) {
      for (let i = 0; i < SIDES; i++) {
        // Offset every other ring by half a tile, like brickwork.
        const a = ((i + (r % 2) * 0.5) / SIDES) * Math.PI * 2;
        // Image across the wall (tangent), its top pointing down the tunnel, facing the axis.
        const across = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0);
        const facing = new THREE.Vector3(-Math.cos(a), -Math.sin(a), 0);
        const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, forward, facing));
        out.push({ pos: new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, -3 - r * tile.gap), quat, img: (r * 3 + i) % TUNNEL_IMAGES.length });
      }
    }
    return out;
  }, [rings, radius, tile.gap]);

  const materials = useMemo(
    () => textures.map((map) => new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, transparent: true, fog: true })),
    [textures],
  );

  useFrame(() => {
    const t = still ? 0.35 : scrollState.tunnel;
    // Fly forward through the tunnel, easing out as the intro ends.
    camera.position.z = -t * (length - 4);
    // A gentle roll that unwinds by the end, so the page below sits level.
    camera.rotation.z = still ? 0 : Math.sin(t * Math.PI) * 0.45;
    const fade = 1 - smoothstep(0.82, 1, t);
    materials.forEach((m) => (m.opacity = fade));
    if (group.current) group.current.visible = fade > 0.001;
    gl.setClearColor(BACKDROP, fade);
  });

  return (
    <group ref={group}>
      {tiles.map((t, k) => (
        <mesh key={k} position={t.pos} quaternion={t.quat} material={materials[t.img]} geometry={plane} />
      ))}
    </group>
  );
}

/** One cube per lit cell of the "GA" monogram used by the classic site's blocks wall. */
function Monogram({ phone, still }: { phone: boolean; still: boolean }) {
  const group = useRef<THREE.Group>(null);
  const { camera, invalidate } = useThree();
  const cells = useMemo(
    () =>
      [...monogram()].map((key, i) => {
        const [x, y] = key.split(',').map(Number);
        // Centre the letters, and give each cube its own burst direction.
        const seed = Math.sin(i * 12.9898) * 43758.5453;
        const r = seed - Math.floor(seed);
        const dir = new THREE.Vector3(Math.cos(r * 6.283), Math.sin(r * 9.1), Math.cos(r * 4.7)).normalize();
        return { home: new THREE.Vector3((x - COLS / 2 + 0.5) * 0.56, (y - WALL_ROWS + 4) * 0.56, 0), dir };
      }),
    [],
  );
  const meshes = useRef<THREE.Mesh[]>([]);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ color: ACCENT, emissive: ACCENT, emissiveIntensity: 0.28, roughness: 0.4, metalness: 0, fog: false, transparent: true }), []);
  const colour = useMemo(() => new THREE.Color(), []);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    const { chapter, local, tunnel, vw, vh } = scrollState;
    const dt = still ? 1 : Math.min(delta, 0.05);
    const damp = (from: number, to: number, speed = 6) => (still ? to : THREE.MathUtils.damp(from, to, speed, dt));

    // Keep the monogram in front of the camera, to the right of the text on wide screens.
    const distance = 9;
    const halfH = Math.tan(THREE.MathUtils.degToRad((phone ? FOV_PHONE : FOV) / 2)) * distance;
    const halfW = halfH * (vw / vh);
    // Big beside the profile; once the chapters start (busier, with charts and lists) it steps back:
    // smaller, fainter and further toward the edge.
    const inChapters = chapter > 0 ? 1 : 0;
    const focus = damp(g.userData.focus ?? 0, inChapters, 3);
    g.userData.focus = focus;
    const x = (phone ? 0.5 : 0.62 + 0.13 * focus) * halfW;
    const y = phone ? halfH * 0.74 : (0.12 - 0.22 * focus) * halfH;
    g.position.set(camera.position.x + x, camera.position.y + y, camera.position.z - distance);
    material.opacity = 1 - (phone ? 0.65 : 0.55) * focus;

    const shown = smoothstep(0.7, 1, tunnel);
    const scale = (phone ? 0.55 : 0.85 - 0.3 * focus) * shown;
    g.scale.setScalar(damp(g.scale.x, Math.max(scale, 0.0001)));
    g.visible = g.scale.x > 0.001;

    // Turn a little per chapter and with scroll inside it, burst at the start of each chapter.
    const i = Math.max(0, chapter);
    g.rotation.y = damp(g.rotation.y, -0.35 + i * 0.5 + (still ? 0 : local * 0.4));
    g.rotation.x = damp(g.rotation.x, 0.12);
    const burst = still || chapter < 0 ? 0 : 0.9 * (1 - smoothstep(0, 0.22, local));
    meshes.current.forEach((m, k) => {
      if (!m) return;
      const c = cells[k];
      m.position.set(c.home.x + c.dir.x * burst, c.home.y + c.dir.y * burst, c.home.z + c.dir.z * burst * 2);
      m.rotation.set(burst * c.dir.x * 2, burst * c.dir.y * 2, 0);
    });

    // Take the chapter's colour; the last chapter gets the accent.
    const target = chapter < 0 ? ACCENT : chapter === CHAPTERS.length - 1 ? ACCENT : colour.set(CHAPTERS[chapter].hue);
    const before = material.color.getHex();
    material.color.lerp(target, still ? 1 : 1 - Math.exp(-6 * dt));
    material.emissive.copy(material.color);
    const recolouring = material.color.getHex() !== before;

    // Keep drawing while anything is still easing toward its target.
    if (!still && (recolouring || Math.abs(g.scale.x - scale) > 0.001 || Math.abs(focus - inChapters) > 0.001 || Math.abs(g.rotation.y - (-0.35 + i * 0.5 + local * 0.4)) > 0.001)) invalidate();
  });

  return (
    <group ref={group}>
      {cells.map((c, k) => (
        <mesh
          key={k}
          ref={(m) => {
            if (m) meshes.current[k] = m;
          }}
          position={c.home}
          material={material}
        >
          <boxGeometry args={[0.5, 0.5, 0.5]} />
        </mesh>
      ))}
    </group>
  );
}
