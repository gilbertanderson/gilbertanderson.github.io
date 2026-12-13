import '../public/design/theme.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import App from './App';
import { content } from './content';
import { makeStore } from './store/store';
import Background from './v3/Background';
import TunnelIntro from './v3/TunnelIntro';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={makeStore()}>
      <App
        content={content}
        intro={<TunnelIntro name={content.site.name} avatar={content.site.avatar} tagline={content.site.headline ?? content.site.title} projectCount={content.projects.length} />}
        background={<Background />}
        guided
      />
    </Provider>
  </StrictMode>,
);
