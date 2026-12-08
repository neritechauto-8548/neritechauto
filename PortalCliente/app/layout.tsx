import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import './globals.css';
import { PortalThemeProvider } from '@/components/theme-provider';

export const metadata: Metadata = {
  title: {default:'Portal do Cliente | NERITECH AUTO',template:'%s | NERITECH AUTO'},
  description:'Acompanhe suas ordens de serviço, consulte seu histórico e responda aos orçamentos com segurança.',
  robots: {index:false,follow:false},
};
export const viewport: Viewport = {width:'device-width',initialScale:1};
export default function RootLayout({children}:{children:React.ReactNode}){
  const ambiente=process.env.APP_ENV;
  const etiqueta=ambiente==='hml'?'HML':ambiente==='dev'?'DEV':null;
  return <html lang="pt-BR" suppressHydrationWarning><head><Script src="/theme-init.js" strategy="beforeInteractive" /></head><body><PortalThemeProvider>{etiqueta&&<span aria-label={"Ambiente " + etiqueta} style={{position:'fixed',zIndex:9999,top:8,left:8,padding:'4px 8px',borderRadius:999,border:'1px solid #d8b04a',background:'#fff7d6',color:'#684b00',fontSize:10,fontWeight:700,letterSpacing:'.06em'}}>{etiqueta}</span>}{children}</PortalThemeProvider></body></html>;
}
