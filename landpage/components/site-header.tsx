'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { IconArrowUpRight, IconMenu2, IconX } from '@tabler/icons-react';
import { loginUrl } from '@/lib/site';
import { ThemePicker, useMarketingTheme } from '@/components/marketing-theme';

const links = [
  { href: '/funcionalidades', label: 'Funcionalidades' },
  { href: '/precos', label: 'Planos e preços' },
  { href: '/sobre', label: 'Sobre nós' },
];

function isCurrentPage(path: string, href: string) {
  return path === href || (href !== '/' && path.startsWith(href + '/'));
}

export function SiteHeader({ environmentBadge }: { environmentBadge: string | null }) {
  const path = usePathname() ?? '/';
  const { resolvedTheme } = useMarketingTheme();
  const [open, setOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [path]);

  const handleEscape = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Escape' || !open) return;
    setOpen(false);
    menuButtonRef.current?.focus();
  };

  return <header className="nl-site-header" onKeyDown={handleEscape}>
    <div className="nl-container nl-header-inner">
      <Link href="/" className="nl-brand" aria-label="NERITECH AUTO — início">
        <Image
          src={resolvedTheme === 'dark' ? '/neritech-logo-white.svg' : '/neritech-logo.svg'}
          alt=""
          width={222}
          height={44}
          className="nl-brand-logo"
          priority
        />
      </Link>

      <nav className="nl-desktop-nav" aria-label="Navegação principal">
        {links.map(item => <Link key={item.href} href={item.href} aria-current={isCurrentPage(path, item.href) ? 'page' : undefined}>
          {item.label}
        </Link>)}
      </nav>

      <div className="nl-header-actions">
        <a href={loginUrl} className="nl-login-button">Entrar</a>
        {environmentBadge && <span className="site-environment-badge">{environmentBadge}</span>}
        <ThemePicker className="nl-theme-picker-desktop" />
        <Link className="nl-header-cta" href="/teste-gratis" aria-current={path === '/teste-gratis' ? 'page' : undefined}>
          Teste grátis <IconArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </div>

      <button
        ref={menuButtonRef}
        className="nl-menu-toggle"
        type="button"
        aria-label={open ? 'Fechar menu' : 'Abrir menu'}
        aria-expanded={open}
        aria-controls="nl-mobile-nav"
        onClick={() => setOpen(value => !value)}
      >
        {open ? <IconX size={23} aria-hidden="true" /> : <IconMenu2 size={23} aria-hidden="true" />}
      </button>
    </div>

    <nav className="nl-mobile-nav" id="nl-mobile-nav" aria-label="Navegação móvel" hidden={!open}>
      {environmentBadge && <span className="site-environment-badge">{environmentBadge}</span>}
      {links.map(item => <Link key={item.href} href={item.href} aria-current={isCurrentPage(path, item.href) ? 'page' : undefined} onClick={() => setOpen(false)}>
        {item.label}
      </Link>)}
      <a href={loginUrl} className="nl-login-button" onClick={() => setOpen(false)}>Entrar</a>
      <ThemePicker className="nl-theme-picker-mobile" />
      <Link href="/teste-gratis" className="nl-header-cta" onClick={() => setOpen(false)}>
        Teste grátis <IconArrowUpRight size={17} aria-hidden="true" />
      </Link>
    </nav>
  </header>;
}
