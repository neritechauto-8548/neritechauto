'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';

const headerlessRoutes = new Set(['/email', '/validar-telefone']);
const footerlessRoutes = new Set(['/teste-gratis', '/bem-vindo', '/email', '/validar-telefone']);

export function ReplicaChrome({ children, environmentBadge }: { children: ReactNode; environmentBadge: string | null }) {
  const pathname = usePathname() ?? '/';
  const showHeader = !headerlessRoutes.has(pathname);
  const showFooter = !footerlessRoutes.has(pathname);

  return <>
    {showHeader && <>
      <SiteHeader environmentBadge={environmentBadge} />
      <div className="nl-header-spacer" aria-hidden="true" />
    </>}
    {children}
    {showFooter && <SiteFooter />}
  </>;
}
