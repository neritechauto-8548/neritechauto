'use client';

import { IconDeviceDesktop, IconMoon, IconSun } from '@tabler/icons-react';
import { usePortalTheme } from '@/components/theme-provider';

export function ThemeSelect() {
  const { preference, ready, setPreference } = usePortalTheme();
  const Icon = preference === 'dark' ? IconMoon : preference === 'light' ? IconSun : IconDeviceDesktop;

  return (
    <label className="theme-select-field">
      <Icon size={18} aria-hidden="true" />
      <span className="sr-only">Tema da interface</span>
      <select
        aria-label="Tema da interface"
        value={preference}
        disabled={!ready}
        onChange={(event) => setPreference(event.target.value as 'system' | 'light' | 'dark')}
      >
        <option value="system">Sistema</option>
        <option value="light">Claro</option>
        <option value="dark">Escuro</option>
      </select>
    </label>
  );
}
