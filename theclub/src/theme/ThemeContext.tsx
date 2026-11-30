import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { applyTheme, clubVars, DEFAULT_PREFS, loadPrefs, savePrefs, type AppearancePrefs } from './themes';

interface ThemeContextValue {
  prefs: AppearancePrefs;
  update: (patch: Partial<AppearancePrefs>) => void;
  reset: () => void;
  /** Scoped CSS variables that put a subtree in a club's colors. */
  clubStyle: (colors: string[]) => React.CSSProperties;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<AppearancePrefs>(loadPrefs);

  useEffect(() => {
    applyTheme(prefs);
    savePrefs(prefs);
  }, [prefs]);

  const update = useCallback((patch: Partial<AppearancePrefs>) => setPrefs((p) => ({ ...p, ...patch })), []);
  const reset = useCallback(() => setPrefs({ ...DEFAULT_PREFS }), []);
  const clubStyle = useCallback((colors: string[]) => clubVars(colors, prefs), [prefs]);

  const value = useMemo(() => ({ prefs, update, reset, clubStyle }), [prefs, update, reset, clubStyle]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
