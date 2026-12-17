import { Suspense, useEffect, useMemo, useRef } from 'react';
import Box from '@mui/material/Box';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { prefersReducedMotion } from '../motion';
import { measureScroll, scrollState, smoothstep } from './scroll';

/** Downsized project screenshots that tile the tunnel walls (all under frontend/public/projects). */
const TUNNEL_IMAGES = [
  'firstpass', 'foundframe', 'theclub', 'sharecrops', 'nutritionscanner', 'bucketseat',
  'reignpropertyholdings', 'restful-api', 'terminal-guidance', 'disaster-drive', 'stormers-mvp',
].map((name) => `/projects/${name}-800.webp`);

const BACKDROP = new THREE.Color('#050608');

/**
 * The home page's 3D layer: a tunnel of project screenshots you fly through at the top. It fades
 * out as the intro ends, uncovering the 3D falling blocks behind it. Decorative only: it sits behind the
 * page, ignores the pointer and is hidden from screen readers.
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
        <Suspense fallback={null}>
          <Tunnel rings={phone ? 10 : 14} radius={phone ? 3.4 : 6} still={still} phone={phone} />
        </Suspense>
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

function Tunnel({ rings, radius, still, phone }: { rings: number; radius: number; still: boolean; phone: boolean }) {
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
    // With reduced motion the camera stays put, but the tunnel still has to clear off the page.
    const t = still ? 0.35 : scrollState.tunnel;
    // Fly forward through the tunnel, easing out as the intro ends.
    camera.position.z = -t * (length - 4);
    // A gentle roll that unwinds by the end, so the page below sits level. On a phone the roll is
    // left out: a tilting picture while the thumb scrolls felt dizzy and clumsy (interviewers, Dec 17 2026).
    camera.rotation.z = still || phone ? 0 : Math.sin(t * Math.PI) * 0.45;
    const fade = 1 - smoothstep(0.82, 1, scrollState.tunnel);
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
