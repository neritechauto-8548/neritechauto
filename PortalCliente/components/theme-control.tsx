'use client';

import { IconDeviceDesktop, IconMoon, IconSun } from '@tabler/icons-react';
import { usePortalTheme } from '@/components/theme-provider';

export function ThemeSwitcher() {
  const { preference, ready, setPreference } = usePortalTheme();
  const Icon = preference === 'dark' ? IconMoon : preference === 'light' ? IconSun : IconDeviceDesktop;
  const nextPreference = preference === 'system' ? 'light' : preference === 'light' ? 'dark' : 'system';
  const labels = { system: 'Sistema', light: 'Claro', dark: 'Escuro' };

  return (
    <button
      type="button"
      className="theme-mode-button"
      aria-label={`Tema atual: ${labels[preference]}. Clique para usar ${labels[nextPreference]}.`}
      title={`Tema atual: ${labels[preference]} · próximo: ${labels[nextPreference]}`}
      disabled={!ready}
      onClick={() => setPreference(nextPreference)}
    >
      <Icon size={20} aria-hidden="true" />
    </button>
  );
}
