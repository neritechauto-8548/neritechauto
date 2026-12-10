'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { IconSunMoon } from '@tabler/icons-react';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

const storageKey = 'neritech-marketing-theme';
type ThemeContextValue = {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  chooseTheme: (preference: ThemePreference) => void;
};

const Context = createContext<ThemeContextValue | null>(null);

function isThemePreference(value: string | null): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

function readPreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(storageKey);
    return isThemePreference(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
}

export function MarketingThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState<ThemePreference>('system');
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('light');
  const preferenceRef = useRef<ThemePreference>('system');
  const mediaRef = useRef<MediaQueryList | null>(null);

  useEffect(() => {
    mediaRef.current = typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

    const resolve = (next: ThemePreference): ResolvedTheme => {
      if (next !== 'system') return next;
      return mediaRef.current?.matches ? 'dark' : 'light';
    };
    const apply = (next: ThemePreference) => {
      preferenceRef.current = next;
      const resolved = resolve(next);
      document.documentElement.dataset.themePreference = next;
      document.documentElement.dataset.theme = resolved;
      setPreference(next);
      setResolvedTheme(resolved);
    };
    const onSystemChange = () => {
      if (preferenceRef.current === 'system') apply('system');
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== storageKey && event.key !== null) return;
      apply(isThemePreference(event.newValue) ? event.newValue : 'system');
    };

    apply(readPreference());
    mediaRef.current?.addEventListener('change', onSystemChange);
    window.addEventListener('storage', onStorage);

    return () => {
      mediaRef.current?.removeEventListener('change', onSystemChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const chooseTheme = (next: ThemePreference) => {
    const resolved = next === 'system'
      ? (mediaRef.current?.matches ? 'dark' : 'light')
      : next;
    preferenceRef.current = next;
    document.documentElement.dataset.themePreference = next;
    document.documentElement.dataset.theme = resolved;
    setPreference(next);
    setResolvedTheme(resolved);
    try {
      window.localStorage.setItem(storageKey, next);
    } catch {
      // A escolha continua ativa nesta aba quando o armazenamento não está disponível.
    }
  };

  return <Context.Provider value={{ preference, resolvedTheme, chooseTheme }}>{children}</Context.Provider>;
}

export function useMarketingTheme() {
  const context = useContext(Context);
  if (!context) throw new Error('MarketingThemeProvider ausente');
  return context;
}

export function ThemePicker({ className = '' }: { className?: string }) {
  const { preference, chooseTheme } = useMarketingTheme();
  return <label className={'nl-theme-picker ' + className}>
    <IconSunMoon size={18} aria-hidden="true" />
    <select
      aria-label="Preferência de tema"
      value={preference}
      onChange={event => chooseTheme(event.target.value as ThemePreference)}
    >
      <option value="system">Sistema</option>
      <option value="light">Claro</option>
      <option value="dark">Escuro</option>
    </select>
  </label>;
}
