import '../public/design/theme.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import App from './App';
import { content } from './content';
import { makeStore } from './store/store';

// The home page is the recruiter view: no 3D tunnel intro and no falling-blocks game behind the text,
// so the page is quick on a phone and the role is clear at once. Only the chapter color glow stays in
// the background. The 3D version lives on at /3d/ (src/threed/main.tsx).
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={makeStore()}>
      <App content={content} background={<></>} recruiter />
    </Provider>
  </StrictMode>,
);
