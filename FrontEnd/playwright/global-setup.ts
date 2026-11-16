import { chromium, type FullConfig } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

export default async function autenticarPlaywright(config: FullConfig): Promise<void> {
  const arquivoSessao = path.resolve('playwright/.auth/session.json');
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
    await pagina.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await pagina.locator('#email').fill(email);
    await pagina.locator('#password').fill(senha);
    await pagina.getByRole('button', { name: /acessar/i }).click();
    await pagina.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 }).catch(() => undefined);

    if (new URL(pagina.url()).pathname.includes('/auth/login')) {
      const texto = await pagina.locator('body').innerText().catch(() => '');
      const acessoNegado = /acesso não permitido|contato com o administrador/i.test(texto);
      throw new Error(acessoNegado
        ? 'A aplicação recusou o acesso da conta de teste. Verifique se ela está autorizada para esta oficina.'
        : 'O login do Playwright não foi concluído. Verifique a disponibilidade da aplicação e da conta de teste.');
    }

    await mkdir(path.dirname(arquivoSessao), { recursive: true });
    await contexto.storageState({ path: arquivoSessao });
    await contexto.close();
  } finally {
    await browser.close();
  }
}
