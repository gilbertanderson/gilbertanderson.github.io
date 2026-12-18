import { Suspense, lazy, useEffect, useState } from 'react';
import BlocksBackground from '../components/BlocksBackground';
import { Safe3D, hasWebGL } from './safe3d';

// three.js, the 3D blocks and the tunnel load after the first page paint, in their own chunk.
const Blocks3D = lazy(() => import('./Blocks3D'));
const Scene3D = lazy(() => import('./Scene3D'));

export default function Background() {
  const [cubes, setCubes] = useState(false);
  const [webgl] = useState(hasWebGL);
  const [painted, setPainted] = useState(false);

  useEffect(() => {
    if (!webgl) return;
    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => setPainted(true));
    });
    return () => {
      cancelAnimationFrame(firstFrame);
      if (secondFrame) cancelAnimationFrame(secondFrame);
    };
  }, [webgl]);

  return (
    <>
      {/* The flat pieces show until WebGL is drawing the 3D ones, and stay if it never does. */}
      <BlocksBackground pieces={!cubes} />
      {/* All one layer, later ones on top: the tunnel covers the blocks until it fades. Each has its
          own boundary, so one failing leaves the other. */}
      {webgl && painted ? (
        <>
          <Safe3D onFail={() => setCubes(false)}>
            <Suspense fallback={null}>
              <Blocks3D onReady={() => setCubes(true)} />
            </Suspense>
          </Safe3D>
          <Safe3D>
            <Suspense fallback={null}>
              <Scene3D />
            </Suspense>
          </Safe3D>
        </>
      ) : null}
    </>
  );
}
