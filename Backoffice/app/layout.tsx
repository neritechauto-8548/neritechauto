import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Providers } from '@/components/providers';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Backoffice | NERITECH AUTO', template: '%s | NERITECH AUTO Backoffice' },
  description: 'Administração segura da plataforma NERITECH AUTO.',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const ambiente = process.env.APP_ENV;
  const etiqueta = ambiente === 'hml' ? 'HML' : ambiente === 'dev' ? 'DEV' : null;
  return <html lang="pt-BR"><body>{etiqueta && <span aria-label={`Ambiente ${etiqueta}`} style={{position:'fixed',zIndex:9999,top:8,left:8,padding:'4px 8px',borderRadius:999,border:'1px solid #d8b04a',background:'#fff7d6',color:'#684b00',fontSize:10,fontWeight:700,letterSpacing:'.06em'}}>{etiqueta}</span>}<Providers>{children}</Providers></body></html>;
}
