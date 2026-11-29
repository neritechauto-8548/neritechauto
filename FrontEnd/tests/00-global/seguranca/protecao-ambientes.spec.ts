import { expect, test } from '../../../playwright/fixtures/index';

test('bloqueia requisições de escrita do navegador e das fixtures API em PRD', { tag: ['@regression', '@readonly', '@security', '@critical'] }, async ({ page, request, ambiente }) => {
  test.skip(ambiente !== 'prd', 'Este cenário valida especificamente a proteção central de PRD.');
  await page.goto('data:text/html,<html><body>protection-check</body></html>');
  const browserRequest = await page.evaluate(async () => {
    try {
      await fetch('http://127.0.0.1:9/api/v1/test-write', { method: 'POST', mode: 'no-cors' });
      return 'sent';
    } catch {
      return 'blocked';
    }
  });
  expect(browserRequest).toBe('blocked');
  expect(() => page.request.post('http://127.0.0.1:9/api/v1/test-write')).toThrow(/bloqueada pela proteção/);
  expect(() => request.delete('http://127.0.0.1:9/api/v1/test-write')).toThrow(/bloqueada pela proteção/);
});
