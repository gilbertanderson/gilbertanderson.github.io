import { StrictMode, Suspense, lazy, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import App from '../App';
import BlocksBackground from '../components/BlocksBackground';
import { content } from '../content';
import { makeStore } from '../store/store';
import TunnelIntro from './TunnelIntro';

// three.js, the 3D blocks and the tunnel load after the page text, in their own chunk.
const Blocks3D = lazy(() => import('./Blocks3D'));
const Scene3D = lazy(() => import('./Scene3D'));

function Background() {
  const [cubes, setCubes] = useState(false);
  return (
    <>
      {/* The flat pieces show until WebGL is drawing the 3D ones. */}
      <BlocksBackground pieces={!cubes} />
      {/* All one layer, later ones on top: the tunnel covers the blocks until it fades. */}
      <Suspense fallback={null}>
        <Blocks3D onReady={() => setCubes(true)} />
        <Scene3D />
      </Suspense>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={makeStore()}>
      <App
        content={content}
        intro={<TunnelIntro name={content.site.name} tagline={content.site.headline ?? content.site.title} projectCount={content.projects.length} />}
        background={<Background />}
        guided
      />
    </Provider>
  </StrictMode>,
);
