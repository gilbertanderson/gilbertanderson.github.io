import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@fontsource-variable/archivo/wdth.css';
import App from './App';
import { ToastProvider } from '@/components/Toast';
import { CHANGE_EVENT } from '@/lib/store';
import './styles/global.css';

const queryClient = new QueryClient();

// Any change to the demo database, in this tab or another, refreshes what's on screen.
window.addEventListener(CHANGE_EVENT, () => {
  void queryClient.invalidateQueries();
});

// GitHub Pages serves static files only, so routes live after the #.
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <App />
        </ToastProvider>
      </QueryClientProvider>
    </HashRouter>
  </React.StrictMode>,
);
