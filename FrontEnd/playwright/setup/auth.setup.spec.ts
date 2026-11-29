import { test, expect, type Browser } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { arquivoSessao, ambientes, nomeVariavel, type Ambiente, type Perfil } from '../config/ambientes';

const permitidas = new Set([
  'NERITECH_TEST_USERNAME', 'NERITECH_TEST_PASSWORD',
  ...(['dev', 'hml', 'prd'] as Ambiente[]).flatMap(ambiente =>
    (['admin', 'operador', 'empresa-a', 'empresa-b', 'readonly'] as Perfil[]).flatMap(perfil =>
      ['USER', 'PASSWORD'].map(campo => nomeVariavel(ambiente, perfil, campo as 'USER' | 'PASSWORD')))),
]);

async function carregarCredenciaisLocais(): Promise<void> {
  try {
    const conteudo = await readFile(path.resolve('.env.test.local'), 'utf8');
    for (const linha of conteudo.split(/\r?\n/)) {
      const match = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (match && permitidas.has(match[1]) && !process.env[match[1]]) {
        process.env[match[1]] = match[2].replace(/^("|')(.*)\1$/, '$2');
      }
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

async function credenciais(ambiente: Ambiente, perfil: Perfil) {
  await carregarCredenciaisLocais();
  const userKey = nomeVariavel(ambiente, perfil, 'USER');
  const passwordKey = nomeVariavel(ambiente, perfil, 'PASSWORD');
  const legacy = ambiente === 'dev' && perfil === 'admin';
  return {
    username: process.env[userKey] ?? (legacy ? process.env.NERITECH_TEST_USERNAME : undefined),
    password: process.env[passwordKey] ?? (legacy ? process.env.NERITECH_TEST_PASSWORD : undefined),
  };
}

async function autenticar(browser: Browser, ambiente: Ambiente, perfil: Perfil): Promise<void> {
  const config = ambientes[ambiente];
  test.skip(!config.enabled, `Ambiente ${ambiente.toUpperCase()} desabilitado; confirme explicitamente antes de executar.`);
  const { username, password } = await credenciais(ambiente, perfil);
  test.skip(!username || !password, `Credenciais ausentes: configure ${nomeVariavel(ambiente, perfil, 'USER')} e ${nomeVariavel(ambiente, perfil, 'PASSWORD')}.`);
  const contexto = await browser.newContext({ baseURL: config.baseURL });
  try {
    const page = await contexto.newPage();
    await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await page.locator('#email').fill(username!);
    await page.locator('#password').fill(password!);
    await page.getByRole('button', { name: /acessar/i }).click();
    await page.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });
    await page.waitForFunction(() => {
      const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
      const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
      const id = typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant;
      return !!token?.access_token && Number(id) > 0;
    }, undefined, { timeout: 30_000 });
    const sessionFile = arquivoSessao(ambiente, perfil);
    await mkdir(path.dirname(sessionFile), { recursive: true });
    await contexto.storageState({ path: sessionFile });
    expect(sessionFile).toContain('.auth');
  } finally {
    await contexto.close();
  }
}

for (const ambiente of ['dev', 'hml', 'prd'] as const) {
  for (const perfil of ['admin', 'operador', 'empresa-a', 'empresa-b', 'readonly'] as const) {
    test(`autentica ${ambiente.toUpperCase()} ${perfil}`, async ({ browser }) => {
      await autenticar(browser, ambiente, perfil);
    });
  }
}
