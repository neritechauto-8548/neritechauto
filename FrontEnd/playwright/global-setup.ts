import { chromium, type FullConfig } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';

export default async function autenticarPlaywright(config: FullConfig): Promise<void> {
  await carregarVariaveisLocais();
  const arquivoSessao = path.resolve(process.env.PLAYWRIGHT_STORAGE_STATE ?? 'playwright/.auth/session.json');
  const email = process.env.NERITECH_TEST_USERNAME ?? process.env.PLAYWRIGHT_USER;
  const senha = process.env.NERITECH_TEST_PASSWORD ?? process.env.PLAYWRIGHT_PASSWORD;
  if (!email || !senha) {
    throw new Error('Credenciais de ambiente do Playwright ausentes. Defina NERITECH_TEST_USERNAME e NERITECH_TEST_PASSWORD.');
  }

  const baseURL = String(config.projects[0]?.use.baseURL ?? 'http://127.0.0.1:4200');
  const browser = await chromium.launch({ headless: true });
  try {
    const contexto = await browser.newContext({ baseURL });
    const pagina = await contexto.newPage();
    await pagina.goto('/auth/login', { waitUntil: 'commit' });
    await pagina.locator('#email').fill(email, { timeout: 60_000 });
    await pagina.locator('#password').fill(senha, { timeout: 60_000 });
    await pagina.getByRole('button', { name: /acessar/i }).click();
    await pagina.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 }).catch(() => undefined);

    if (new URL(pagina.url()).pathname.includes('/auth/login')) {
      const texto = await pagina.locator('body').innerText().catch(() => '');
      const acessoNegado = /acesso não permitido|contato com o administrador/i.test(texto);
      throw new Error(acessoNegado
        ? 'A aplicação recusou o acesso da conta de teste. Verifique se ela está autorizada para esta oficina.'
        : 'O login do Playwright não foi concluído. Verifique a disponibilidade da aplicação e da conta de teste.');
    }

    await pagina.waitForFunction(() => {
      const valor = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
      const empresaId = typeof valor === 'object' ? valor?.id ?? valor?.empresaId ?? valor?.tenantId : valor;
      const sessao = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
      return Number(empresaId) > 0 && !!sessao?.access_token;
    }, undefined, { timeout: 60_000 });

    await mkdir(path.dirname(arquivoSessao), { recursive: true });
    await contexto.storageState({ path: arquivoSessao });
    await contexto.close();
  } finally {
    await browser.close();
  }
}

async function carregarVariaveisLocais(): Promise<void> {
  try {
    const conteudo = await readFile(path.resolve('.env.test.local'), 'utf8');
    for (const linha of conteudo.split(/\r?\n/)) {
      const correspondencia = linha.match(/^\s*(NERITECH_TEST_USERNAME|NERITECH_TEST_PASSWORD)\s*=\s*(.*?)\s*$/);
      if (correspondencia && !process.env[correspondencia[1]]) {
        process.env[correspondencia[1]] = correspondencia[2].replace(/^(["'])(.*)\1$/, '$2');
      }
    }
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code !== 'ENOENT') throw erro;
  }
}
