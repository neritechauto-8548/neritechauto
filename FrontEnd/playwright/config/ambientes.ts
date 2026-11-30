import path from 'node:path';

export type Ambiente = 'dev' | 'hml' | 'prd';
export type Perfil = 'admin' | 'operador' | 'empresa-a' | 'empresa-b' | 'readonly';

const confirmacaoHml = process.env.PLAYWRIGHT_HML_CONFIRMED === '1';
const confirmacaoPrd = process.env.PLAYWRIGHT_PRD_CONFIRMED === '1';

export const ambientes = {
  dev: {
    baseURL: process.env.PLAYWRIGHT_DEV_URL ?? process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4200',
    apiURL: process.env.PLAYWRIGHT_DEV_API_URL ?? process.env.E2E_API_URL ?? 'http://127.0.0.1:8080/api',
    enabled: true,
    writes: true,
  },
  hml: {
    baseURL: process.env.PLAYWRIGHT_HML_URL ?? 'https://app-hml.neritechauto.com.br',
    apiURL: process.env.PLAYWRIGHT_HML_API_URL ?? 'https://api-hml.neritechauto.com.br',
    enabled: confirmacaoHml,
    writes: confirmacaoHml && process.env.PLAYWRIGHT_HML_WRITES === '1',
  },
  prd: {
    baseURL: process.env.PLAYWRIGHT_PRD_URL ?? '',
    apiURL: process.env.PLAYWRIGHT_PRD_API_URL ?? '',
    enabled: confirmacaoPrd && !!process.env.PLAYWRIGHT_PRD_URL,
    writes: false,
  },
} as const;

export const perfisPorAmbiente: Record<Ambiente, Perfil[]> = {
  dev: ['admin', 'operador', 'empresa-a', 'empresa-b'],
  hml: ['admin', 'operador', 'empresa-a', 'empresa-b'],
  prd: ['readonly'],
};

export function arquivoSessao(ambiente: Ambiente, perfil: Perfil): string {
  return path.resolve('playwright/.auth', `${ambiente}-${perfil}.json`);
}

export function nomeVariavel(ambiente: Ambiente, perfil: Perfil, campo: 'USER' | 'PASSWORD'): string {
  return `PLAYWRIGHT_${ambiente.toUpperCase()}_${perfil.toUpperCase().replace('-', '_')}_${campo}`;
}
