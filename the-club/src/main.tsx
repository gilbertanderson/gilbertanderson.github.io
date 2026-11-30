import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@fontsource-variable/bodoni-moda/opsz.css';
import '@fontsource-variable/atkinson-hyperlegible-next/wght.css';
import '@fontsource/pinyon-script/latin-400';
import '@fontsource/big-shoulders-display/latin-800';
import App from './App';
import { ApiError } from '@/lib/api';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider, showGlobalToast } from '@/components/atoms/Toast';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ThemeProvider } from '@/theme/ThemeContext';
import { applyTheme, loadPrefs } from '@/theme/themes';
import { CHANGE_EVENT } from '@/lib/demo/store';
import { startMemberClock } from '@/lib/demo/members';
import { registerAppServiceWorker } from '@/lib/serviceWorker';
import './styles/global.css';

// Paint the saved theme before React renders, so there's no flash of the default.
applyTheme(loadPrefs());

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error) => {
      if (error instanceof ApiError && (error.status === 401 || error.status === 404)) return;
      showGlobalToast(error instanceof Error ? error.message : 'Something went wrong. Try again.');
    },
  }),
  defaultOptions: { queries: { staleTime: 20_000, retry: 1 } },
});

// When the in-browser backend changes (a member replied, another tab wrote),
// refresh whatever is on screen. This stands in for polling a real API.
window.addEventListener(CHANGE_EVENT, () => {
  void queryClient.invalidateQueries();
});
startMemberClock();

// GitHub Pages serves static files only, so routes live after the #.
createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <ThemeProvider>
      <HashRouter>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <ToastProvider>
              <App />
            </ToastProvider>
          </AuthProvider>
        </QueryClientProvider>
      </HashRouter>
    </ThemeProvider>
  </ErrorBoundary>,
);

registerAppServiceWorker();
