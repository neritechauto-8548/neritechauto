import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

type Ambiente = 'dev' | 'hml' | 'prd';
type Fixtures = { ambiente: Ambiente; apiURL: string };

async function bloquearMutacoes(page: Page, ambiente: Ambiente): Promise<void> {
  if (ambiente === 'dev') return;
  const somenteLeitura = async (route: import('@playwright/test').Route) => {
    const method = route.request().method().toUpperCase();
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      await route.abort('blockedbyclient');
      return;
    }
    await route.continue();
  };
  await page.route('**/*', somenteLeitura);

  // Intercepta também chamadas APIRequestContext feitas por page.request.
  const api = page.request as APIRequestContext & Record<string, unknown>;
  for (const method of ['post', 'put', 'patch', 'delete', 'fetch']) {
    const original = api[method];
    if (typeof original !== 'function') continue;
    Object.defineProperty(api, method, {
      configurable: true,
      value: (...args: unknown[]) => {
        const requestMethod = method === 'fetch'
          ? String((args[1] as { method?: string } | undefined)?.method ?? 'GET').toUpperCase()
          : method.toUpperCase();
        if (!['GET', 'HEAD', 'OPTIONS'].includes(requestMethod)) {
          throw new Error(`Operação ${requestMethod} bloqueada pela proteção do ambiente ${ambiente.toUpperCase()}.`);
        }
        return (original as (...parameters: unknown[]) => unknown).apply(api, args);
      },
    });
  }
}

export const test = base.extend<Fixtures>({
  apiURL: async ({}, use, testInfo) => {
    await use(String(testInfo.project.metadata.apiURL ?? process.env.NERITECH_TEST_API_URL ?? 'http://127.0.0.1:8080/api'));
  },
  ambiente: async ({}, use, testInfo) => {
    await use((testInfo.project.metadata.ambiente as Ambiente | undefined) ?? 'dev');
  },
  page: async ({ page, ambiente }, use) => {
    await bloquearMutacoes(page, ambiente);
    await mkdir(path.resolve('playwright/results/evidence'), { recursive: true });
    await use(page);
  },
  request: async ({ request, ambiente }, use) => {
    if (ambiente === 'dev') return use(request);
    const guarded = new Proxy(request, {
      get(target, property) {
        const value = Reflect.get(target, property, target);
        if (!['post', 'put', 'patch', 'delete', 'fetch'].includes(String(property)) || typeof value !== 'function') return value;
        return (...args: unknown[]) => {
          const method = property === 'fetch'
            ? String((args[1] as { method?: string } | undefined)?.method ?? 'GET').toUpperCase()
            : String(property).toUpperCase();
          if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) throw new Error(`Operação ${method} bloqueada pela proteção do ambiente ${ambiente.toUpperCase()}.`);
          return value.apply(target, args);
        };
      },
    });
    await use(guarded);
  },
});

export { expect };
export type { APIRequestContext, Browser, BrowserContext, Locator, Page, Request, Response } from '@playwright/test';
