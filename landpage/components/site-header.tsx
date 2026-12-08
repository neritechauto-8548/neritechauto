'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { loginUrl } from '@/lib/site';
import { ThemeToggle, useMarketingTheme } from '@/components/marketing-theme';

const links = [{href:'/funcionalidades',label:'Funcionalidades'},{href:'/precos',label:'Planos'},{href:'/sobre',label:'Quem somos'}];

export function SiteHeader({ environmentBadge }: { environmentBadge:string|null }) {
  const path = usePathname();
  const {theme}=useMarketingTheme();
  const [open, setOpen] = useState(false);
  return <header className="nl-site-header"><div className="nl-container nl-header-inner"><Link href="/" className="nl-brand" aria-label="NERITECH AUTO — início"><Image src={theme==='dark'?'/neritech-logo-white.svg':'/neritech-logo.svg'} alt="" width={222} height={44} className="nl-brand-logo" priority /></Link><nav className="nl-desktop-nav" aria-label="Navegação principal">{links.map(item => <Link key={item.href} href={item.href} aria-current={path===item.href?'page':undefined}>{item.label}</Link>)}</nav><div className="nl-header-actions"><a href={loginUrl} className="nl-login-button">Entrar</a>{environmentBadge&&<span className="site-environment-badge" aria-label={`Ambiente ${environmentBadge}`}>{environmentBadge}</span>}<ThemeToggle className="header-theme-desktop" /><Link className="nl-header-cta" href="/teste-gratis" aria-current={path==='/teste-gratis'?'page':undefined}>Teste grátis <ArrowUpRight size={16}/></Link></div><button className="nl-menu-toggle" type="button" aria-label={open?'Fechar menu':'Abrir menu'} aria-expanded={open} aria-controls="nl-mobile-nav" onClick={() => setOpen(value=>!value)}>{open?<X size={23}/>:<Menu size={23}/>}</button></div>{open && <nav className="nl-mobile-nav" id="nl-mobile-nav" aria-label="Navegação móvel">{environmentBadge&&<span className="site-environment-badge" aria-label={`Ambiente ${environmentBadge}`}>{environmentBadge}</span>}{links.map(item=><Link key={item.href} href={item.href} aria-current={path===item.href?'page':undefined} onClick={()=>setOpen(false)}>{item.label}</Link>)}<a href={loginUrl} className="nl-login-button">Entrar</a><ThemeToggle className="header-theme-mobile" /><Link href="/teste-gratis" className="nl-header-cta" onClick={()=>setOpen(false)}>Teste grátis <ArrowUpRight size={16}/></Link></nav>}</header>;
}
