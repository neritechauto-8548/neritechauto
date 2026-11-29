const { readFileSync } = require('node:fs');
const { chromium, expect: playwrightExpect } = require('@playwright/test');

const dados = JSON.parse(readFileSync(0, 'utf8'));
const sistema = new URL(dados.sistema);
const api = new URL(dados.api);
const rotaAssinatura = '/configuracoes/assinatura';
const timeout = 30_000;
const expect = playwrightExpect.configure({ timeout: 20_000 });
const valoresMensais = new Map([
  ['NeriTech Pro', 'R$ 79,90'],
  ['NeriTech Ultra', 'R$ 230,00'],
]);

if (![sistema, api].every(url => url.protocol === 'http:' && url.hostname === '127.0.0.1') ||
    !/^stripe-qa-[\w-]+@neritech\.test$/.test(dados.email)) {
  throw new Error('A homologação exige a aplicação local e uma conta sintética.');
}

let etapa = 'iniciar Chromium';
let pagina;
const respostasApi = new Map();

async function informarSeVisivel(campo, valor) {
  if (await campo.isVisible()) await campo.fill(valor);
}

async function preencherCartao(numero) {
  const numeroCartao = pagina.locator('#cardNumber').first();
  if (!await numeroCartao.isVisible()) {
    const cartao = pagina.getByRole('button', { name: /^(cartão|card)$/i });
    if (await cartao.first().isVisible()) await cartao.first().click();
  }
  await numeroCartao.fill(numero);
  await pagina.locator('#cardExpiry').fill('1234');
  await pagina.locator('#cardCvc').fill('123');
  await informarSeVisivel(pagina.locator('#billingName'), 'Oficina QA Stripe');
  const pais = pagina.locator('select#billingCountry');
  if (await pais.isVisible()) await pais.selectOption('US');
  await informarSeVisivel(pagina.locator('#billingPostalCode'), '10001');
  await informarSeVisivel(pagina.locator('#billingAddressLine1'), '123 Test Street');
  await informarSeVisivel(pagina.locator('#billingLocality'), 'New York');
  const estado = pagina.locator('select#billingAdministrativeArea');
  if (await estado.isVisible()) await estado.selectOption('NY');
  const salvar = pagina.getByRole('checkbox', { name: /save my information|salvar meus dados/i });
  if (await salvar.first().isVisible() && await salvar.first().isChecked()) await salvar.first().uncheck();
}

async function aguardarPlanoAtivo(plano) {
  await pagina.goto(rotaAssinatura, { waitUntil: 'commit' });
  await expect(async () => {
    const resumo = pagina.locator('main section').first();
    if (await resumo.getByText(plano, { exact: true }).count() &&
        await resumo.getByText('Ativa', { exact: true }).count()) return;
    const atualizar = pagina.getByRole('button', { name: /atualizar/i });
    if (await atualizar.isEnabled()) await atualizar.click();
    await expect(resumo.getByText(plano, { exact: true })).toBeVisible({ timeout: 2500 });
    await expect(resumo.getByText('Ativa', { exact: true })).toBeVisible({ timeout: 2500 });
  }).toPass({ timeout: 45_000, intervals: [500, 1000, 2000] });
}

async function verificarOfertaMensal() {
  await pagina.getByRole('tab', { name: 'Planos', exact: true }).click();
  const oferta = pagina.locator('section').filter({ has: pagina.getByRole('heading', { name: 'Planos disponíveis' }) });
  await expect(oferta.getByText('Cobrança mensal', { exact: true })).toBeVisible();
  await expect(oferta.locator('article')).toHaveCount(valoresMensais.size);
  for (const [nome, valor] of valoresMensais) {
    const plano = oferta.locator('article').filter({ has: pagina.getByRole('heading', { name: nome, exact: true }) });
    await expect(plano).toContainText(valor);
    await expect(plano.getByText('/mês', { exact: true })).toBeVisible();
  }
}

async function verificarFaturaPaga(nomePlano) {
  await pagina.getByRole('tab', { name: 'Pagamentos e faturas', exact: true }).click();
  const fatura = pagina.getByRole('row')
    .filter({ has: pagina.getByRole('cell', { name: 'PAGO', exact: true }) })
    .filter({ has: pagina.getByRole('cell', { name: valoresMensais.get(nomePlano), exact: true }) });
  await expect(fatura.first().getByRole('link', { name: 'Abrir fatura' })).toBeVisible();
}

async function trocarPlano() {
  await pagina.getByRole('tab', { name: 'Planos', exact: true }).click();
  etapa = 'abrir Portal pelo plano de destino';
  const concorrente = pagina.locator('article').filter({ has: pagina.getByRole('heading', { name: dados.trocarPara, exact: true }) });
  await concorrente.getByRole('button', { name: /trocar pelo portal/i }).click();
  // O backend do teste exige chave de sandbox. A URL do Portal pode redirecionar
  // para outro caminho no mesmo domínio antes que a interface fique disponível.
  await pagina.waitForURL(url => url.origin === 'https://billing.stripe.com', { waitUntil: 'commit' });
  await expect(pagina.getByText(/^(sandbox|ambiente de teste)$/i).first()).toBeVisible();

  etapa = 'selecionar alteração no Portal';
  const alterar = /update (plan|subscription)|change (plan|subscription)|alterar (o )?(plano|assinatura)|atualizar (o )?(plano|assinatura)|trocar (de )?plano/i;
  await pagina.getByRole('link', { name: alterar }).or(pagina.getByRole('button', { name: alterar })).first().click();
  await expect(pagina.getByText(dados.trocarPara, { exact: true }).first()).toBeVisible();
  etapa = 'selecionar o preço mensal no Portal';
  await pagina.getByText(/^(select|selecionar)$/i).click();
  etapa = 'avançar para a confirmação no Portal';
  await pagina.getByText(/^(continue|continuar|review changes|revisar alterações)$/i).click();
  etapa = 'confirmar alteração mensal';
  const confirmar = /confirm|subscribe|pay now|assinar|pagar agora|atualizar (o )?plano/i;
  const confirmacao = pagina.getByRole('button', { name: confirmar }).or(pagina.getByRole('link', { name: confirmar })).first();
  await confirmacao.click();
  await expect(confirmacao).toBeHidden();
  etapa = 'voltar do Portal para Minha assinatura';
  await pagina.getByRole('link', { name: /^(return to|voltar para) /i }).click();
  await pagina.waitForURL(url => url.origin === sistema.origin && url.pathname === rotaAssinatura,
    { waitUntil: 'commit' });
  etapa = 'verificar novo plano no sistema';
  await aguardarPlanoAtivo(dados.trocarPara);
}

(async () => {
  const browser = await chromium.launch();
  try {
    const contexto = await browser.newContext({ baseURL: sistema.origin, locale: 'en-US', serviceWorkers: 'block' });
    await contexto.route(url => url.origin === sistema.origin && url.pathname.startsWith('/api/'), async route => {
      const destino = new URL(route.request().url());
      const headers = { ...route.request().headers() };
      // Simula o proxy /api do mesmo domínio com o backend local em outra porta.
      delete headers.origin;
      const resposta = await route.fetch({
        url: api.origin + api.pathname.replace(/\/$/, '') + destino.pathname.slice(4) + destino.search,
        headers,
        maxRedirects: 0,
      });
      await route.fulfill({ response: resposta });
    });
    await contexto.route(url => url.hostname === 'api.neritechauto.com.br', route => route.abort());
    await contexto.route(url => url.hostname.endsWith('.tawk.to'), route => route.abort());
    pagina = await contexto.newPage();
    pagina.setDefaultTimeout(timeout);
    pagina.setDefaultNavigationTimeout(timeout);
    pagina.on('response', resposta => {
      const url = new URL(resposta.url());
      if (url.origin === sistema.origin && url.pathname.startsWith('/api/v1/assinatura/')) {
        respostasApi.set(url.pathname.split('/').pop(), resposta.status());
      }
    });

    etapa = 'carregar formulário do Angular';
    await pagina.goto('/auth/login?returnUrl=' + encodeURIComponent(rotaAssinatura), { waitUntil: 'commit' });
    await pagina.locator('#email').fill(dados.email, { timeout: 60_000 });
    await pagina.locator('#password').fill(dados.senha);
    etapa = 'autenticar pela API';
    const respostaLogin = pagina.waitForResponse(resposta => new URL(resposta.url()).pathname === '/api/auth/login'
      && resposta.request().method() === 'POST');
    await pagina.getByRole('button', { name: /acessar/i }).click();
    const login = await respostaLogin;
    if (!login.ok()) {
      etapa += ' (HTTP ' + login.status() + ')';
      throw new Error('Login rejeitado.');
    }
    etapa = 'carregar Minha assinatura com a sessão autenticada';
    await pagina.waitForFunction(() => !!JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null')?.access_token);
    await pagina.waitForURL(url => url.origin === sistema.origin && url.pathname === rotaAssinatura, { timeout: 60_000 });
    await expect(pagina.getByRole('heading', { name: 'Minha assinatura' })).toBeVisible();
    etapa = 'verificar catálogo e valores mensais';
    await verificarOfertaMensal();

    if (dados.somentePortal) {
      etapa = 'verificar assinatura e fatura preparadas no sandbox';
      await aguardarPlanoAtivo(dados.plano);
      await verificarFaturaPaga(dados.plano);
      if (dados.trocarPara) await trocarPlano();
      console.log('Jornada do Portal concluída com fatura de sandbox.');
      return;
    }

    etapa = 'abrir Checkout mensal pelo sistema';
    const cartaoPlano = pagina.locator('article').filter({ has: pagina.getByRole('heading', { name: dados.plano, exact: true }) });
    await cartaoPlano.getByRole('button', { name: /continuar para contratação/i }).click();
    await pagina.waitForURL(url => url.hostname === 'checkout.stripe.com', { waitUntil: 'commit' });
    const checkout = new URL(pagina.url());
    if (checkout.protocol !== 'https:' || !/\/cs_test_/.test(checkout.pathname)) throw new Error('Checkout fora do sandbox.');
    etapa = 'carregar formulário de pagamento no Stripe';
    await pagina.locator('#cardNumber:visible, button[type="submit"]:visible').first().waitFor({ timeout: 60_000 });
    const submit = pagina.locator('button[type="submit"]').last();

    if (dados.verificarRecusa) {
      etapa = 'confirmar mensagem de cartão recusado';
      await preencherCartao('4000000000000002');
      await submit.click();
      await pagina.getByText(/card was declined|cartão foi recusado|card (was )?declined/i).first().waitFor();
    }

    etapa = 'pagar com cartão de teste';
    await preencherCartao('4242424242424242');
    await submit.click();
    await pagina.waitForURL(url => url.origin === sistema.origin && url.pathname === rotaAssinatura,
      { timeout: 45_000, waitUntil: 'commit' });
    etapa = 'verificar assinatura ativa e fatura paga';
    await aguardarPlanoAtivo(dados.plano);
    await verificarFaturaPaga(dados.plano);

    if (dados.trocarPara) await trocarPlano();
    console.log('Fluxo autenticado de cobrança concluído.');
  } catch (erro) {
    console.error('Etapa incompleta: ' + etapa + ' (' + erro.name + ').');
    if (pagina) {
      const botoes = await pagina.getByRole('button').allTextContents().catch(() => []);
      console.error('Ações de cobrança visíveis: ' + botoes.map(texto => texto.trim())
        .filter(texto => /^(alterar|atualizar|confirmar|contratar|trocar|continuar|assinar|confirm|update|change|continue|subscribe|pay|pagar|card|cartão|gerenciar|acessar)/i.test(texto))
        .map(texto => texto.slice(0, 60)).join(' | '));
      const campos = await pagina.locator('input:visible, select:visible').evaluateAll(elementos =>
        elementos.map(campo => campo.id || campo.name).filter(nome => /^[a-z][\w-]{1,40}$/i.test(nome))).catch(() => []);
      if (campos.length) console.error('Campos da interface: ' + campos.join(', '));
      if (respostasApi.size) console.error('Respostas da assinatura: ' + [...respostasApi].map(([acao, status]) => acao + '=' + status).join(', '));
    }
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})().catch(() => {
  console.error('Não foi possível iniciar o navegador de homologação.');
  process.exitCode = 1;
});
