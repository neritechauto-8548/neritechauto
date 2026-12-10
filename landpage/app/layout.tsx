import type { Metadata } from 'next';
import '@fontsource-variable/inter';
import '@fontsource-variable/manrope';
import { ReplicaChrome } from '@/components/replica-chrome';
import { MarketingThemeProvider } from '@/components/marketing-theme';
import { environmentBadge, isPublicIndexingEnabled, siteUrl, signature } from '@/lib/site';
import './globals.css';
import './marketing.css';
import './rebuild.css';
import './landing-fidelity.css';
import './reference-fidelity.css';
import './reference-about.css';
import './reference-original.css';
import './home-card-size.css';
import './neritech-brand.css';
import './marketing-dark.css';
import './home-feature-cards.css';
import './site-chrome.css';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default:'NERITECH AUTO | Gestão para oficinas',template:'%s | NERITECH AUTO' },
  description:signature,
  robots:{index:isPublicIndexingEnabled,follow:isPublicIndexingEnabled},
  openGraph:{locale:'pt_BR',siteName:'NERITECH AUTO',type:'website',images:[{url:'/images/home/hero-oficina-neritech.png',width:1672,height:940,alt:'NERITECH AUTO — gestão para oficinas mecânicas'}]},
  twitter:{card:'summary_large_image'},
  icons:{icon:'/favicon.svg'}
};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>) {
 return <html lang="pt-BR" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:`(function(){var k='neritech-marketing-theme',p='system',d=document.documentElement;try{var v=localStorage.getItem(k);if(v==='light'||v==='dark'||v==='system')p=v}catch(e){}var m=typeof window.matchMedia==='function'?window.matchMedia('(prefers-color-scheme: dark)'):null;var t=p==='system'?(m&&m.matches?'dark':'light'):p;d.dataset.themePreference=p;d.dataset.theme=t})();`}} /></head><body><MarketingThemeProvider><a className="skip-link" href="#conteudo">Ir para o conteúdo</a><ReplicaChrome environmentBadge={environmentBadge}>{children}</ReplicaChrome></MarketingThemeProvider></body></html>;
}
