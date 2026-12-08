export type SiteEnvironment = 'dev' | 'hml' | 'prd' | 'unknown';

const configuredEnvironment = process.env.APP_ENV;
export const siteEnvironment: SiteEnvironment = process.env.NODE_ENV === 'development' && configuredEnvironment !== 'hml'
  ? 'dev'
  : configuredEnvironment === 'dev' || configuredEnvironment === 'hml' || configuredEnvironment === 'prd'
    ? configuredEnvironment
    : 'unknown';

const isLoopback = (host: string) => ['localhost', '127.0.0.1', '[::1]', '::1'].includes(host.toLowerCase());

function environmentUrl(value: string | undefined) {
  if (!value?.trim()) return undefined;
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase();
    const local = url.protocol === 'http:' && isLoopback(host);
    const neritechHost = host === 'neritechauto.com.br' || host.endsWith('.neritechauto.com.br');
    const isHmlHost = neritechHost && host.includes('hml');
    const isProductionHost = neritechHost && !isHmlHost;

    if (siteEnvironment === 'dev' && local) return url.toString();
    if (siteEnvironment === 'hml' && url.protocol === 'https:' && isHmlHost) return url.toString();
    if (siteEnvironment === 'prd' && url.protocol === 'https:' && isProductionHost) return url.toString();
    return undefined;
  } catch {
    return undefined;
  }
}

const defaultSiteUrl = siteEnvironment === 'dev'
  ? 'http://127.0.0.1:3000/'
  : siteEnvironment === 'hml'
    ? 'https://hml.neritechauto.com.br/'
    : siteEnvironment === 'prd'
      ? 'https://neritechauto.com.br/'
      : 'http://127.0.0.1:3000/';

export const siteUrl = environmentUrl(process.env.NEXT_PUBLIC_SITE_URL) || defaultSiteUrl;
export const isPublicIndexingEnabled = siteEnvironment === 'prd' && process.env.NODE_ENV === 'production';
export const environmentBadge = siteEnvironment === 'dev' ? 'DEV' : siteEnvironment === 'hml' ? 'HML' : null;
export const signature = 'Mais controle na oficina. Mais resultado no caixa.';
export const heroTitle = 'Mais controle na oficina. Mais resultado no caixa.';
export const heroSupport = 'Cada orçamento conta. Cada resultado importa.';
export const heroSubtitle = 'Crie orçamentos, acompanhe os serviços e tenha controle sobre custos, margens e lucro. Tudo em uma plataforma de gestão para oficinas.';
export const trialUrl = '/teste-gratis';
const defaultAppUrl = siteEnvironment === 'dev'
  ? 'http://127.0.0.1:4200/auth/login'
  : siteEnvironment === 'hml'
    ? 'https://app-hml.neritechauto.com.br/'
    : siteEnvironment === 'prd'
      ? 'https://app.neritechauto.com.br/'
      : 'http://127.0.0.1:4200/auth/login';
export const loginUrl = environmentUrl(process.env.NEXT_PUBLIC_APP_URL) || defaultAppUrl;
export const nav = [{ href: '/funcionalidades', label: 'Funcionalidades' }, { href: '/precos', label: 'Planos' }, { href: '/sobre', label: 'Quem somos' }, { href: '/blog', label: 'Blog' }];
export function pageMetadata(title: string, description: string, path: string) { return { title, description, alternates: { canonical: path }, openGraph: { title, description, url: path, siteName: 'NERITECH AUTO', locale: 'pt_BR', type: 'website' as const } }; }
