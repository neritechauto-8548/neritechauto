'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type PortalThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'neritech-portal-theme';
type ThemeContextValue = {
  preference: PortalThemePreference;
  ready: boolean;
  setPreference: (preference: PortalThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function isPreference(value: string | null): value is PortalThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

function applyPreference(preference: PortalThemePreference) {
  if (preference === 'system') {
    document.documentElement.dataset.theme =
      window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    return;
  }
  document.documentElement.dataset.theme = preference;
}

export function PortalThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<PortalThemePreference>('system');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (isPreference(stored)) setPreferenceState(stored);
    } catch {
      // O tema do sistema continua disponível sem armazenamento local.
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    applyPreference(preference);
    try {
      window.localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // A preferência continua aplicada na sessão atual.
    }
    if (preference === 'system') {
      const media = window.matchMedia?.('(prefers-color-scheme: dark)');
      if (media) {
        const updateFromSystem = () => applyPreference('system');
        media.addEventListener('change', updateFromSystem);
        return () => media.removeEventListener('change', updateFromSystem);
      }
    }
  }, [preference, ready]);

  useEffect(() => {
    function syncPreference(event: StorageEvent) {
      if (event.key !== STORAGE_KEY) return;
      setPreferenceState(isPreference(event.newValue) ? event.newValue : 'system');
    }
    window.addEventListener('storage', syncPreference);
    return () => window.removeEventListener('storage', syncPreference);
  }, []);

  const setPreference = useCallback((next: PortalThemePreference) => setPreferenceState(next), []);
  const value = useMemo(() => ({ preference, ready, setPreference }), [preference, ready, setPreference]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function usePortalTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('usePortalTheme precisa estar dentro de PortalThemeProvider.');
  return context;
}
