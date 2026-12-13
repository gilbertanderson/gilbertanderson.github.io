import '../../public/design/theme.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { makeTheme } from '../theme';
import StrikeWorksPage from './StrikeWorksPage';

const theme = makeTheme();
const defaultMode = window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'system' : 'dark';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Same storage keys as the main site, so a visitor's light or dark choice carries over. */}
    <ThemeProvider theme={theme} defaultMode={defaultMode} modeStorageKey="ga-color-mode" colorSchemeStorageKey="ga-color-scheme">
      <CssBaseline />
      <StrikeWorksPage />
    </ThemeProvider>
  </StrictMode>,
);
