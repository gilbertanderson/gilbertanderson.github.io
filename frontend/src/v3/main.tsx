import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import App from '../App';
import { content } from '../content';
import { makeStore } from '../store/store';
import TunnelIntro from './TunnelIntro';

// three.js and the scene load after the page text, in their own chunk.
const Scene3D = lazy(() => import('./Scene3D'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={makeStore()}>
      <App
        content={content}
        intro={<TunnelIntro name={content.site.name} tagline={content.site.headline ?? content.site.title} projectCount={content.projects.length} />}
        background={
          <Suspense fallback={null}>
            <Scene3D />
          </Suspense>
        }
      />
    </Provider>
  </StrictMode>,
);
