import { expect, test } from './../../../playwright/fixtures/index';

let API = process.env.NERITECH_TEST_API_URL ?? 'http://127.0.0.1:8080/api';
const CONFIGURACOES = '/v1/configuracoes-complementares-empresa';
const GRUPO_TAG = 'ORDEM_SERVICO_TAG_ITEM';

test.beforeEach(async ({ apiURL }) => { API = apiURL; });

function listaJson(valor: any): any[] {
  return Array.isArray(valor) ? valor : valor?.data ?? valor?.content ?? [];
}

async function solicitarApi(page: any, metodo: string, url: string, data?: unknown) {
  const token = await page.evaluate(() => {
    const armazenado = localStorage.getItem('ng-matero-token');
    return armazenado ? JSON.parse(armazenado).access_token : null;
  });
  expect(token).toBeTruthy();
  const endereco = `${API}${url}`;
  return page.request.fetch(endereco, {
    method: metodo,
    headers: { Authorization: `Bearer ${token}` },
    ...(data === undefined ? {} : { data })
  });
}

async function limparTagsSinteticas(page: any): Promise<void> {
  const consulta = await solicitarApi(page, 'GET', `/v1/itens-configuracao?grupo=${GRUPO_TAG}&busca=TESTE_MVP_EMPRESA_`);
  expect(consulta.ok()).toBeTruthy();
  const tags = listaJson(await consulta.json()).filter((item: any) => item.descricao.startsWith('TESTE_MVP_EMPRESA_'));
  for (const tag of tags) {
    const remocao = await solicitarApi(page, 'DELETE', `/v1/itens-configuracao/${tag.id}?grupo=${GRUPO_TAG}`);
    expect(remocao.ok()).toBeTruthy();
  }
}

test.describe('Empresa — persistência PostgreSQL autenticada', () => {
  test('oculta os controles de status e matriz e preserva Configurações', { tag: ["@regression","@admin","@readonly"] }, async ({ page }) => {
    await page.goto('/configuracoes/empresa');

    await expect(page.getByRole('button', { name: /Configurações/ }).first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: /^Inativar$/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Ativo$/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Inativo$/ })).toHaveCount(0);
    await expect(page.getByText('Empresa principal', { exact: true })).toHaveCount(0);
    await expect(page.getByText(/Habilitar empresa/i)).toHaveCount(0);
  });

  test('bloqueia alterações genéricas de status/hierarquia e exclusão pela API', { tag: ["@regression","@admin","@business","@integration","@write"] }, async ({ page }) => {
    await page.goto('/configuracoes/empresa');
    await expect(page.getByRole('button', { name: /Configurações/ }).first()).toBeVisible({ timeout: 30_000 });
    const empresaId = await page.evaluate(() => {
      const valor = localStorage.getItem('tenantId');
      const convertido = valor ? JSON.parse(valor) : null;
      return Number(convertido && typeof convertido === 'object'
        ? convertido.id ?? convertido.tenantId ?? convertido.empresaId : convertido);
    });
    expect(Number.isSafeInteger(empresaId)).toBeTruthy();

    const apiAutenticada = (metodo: string, rota: string, data?: unknown) =>
      solicitarApi(page, metodo, rota, data);

    const respostaEmpresa = await apiAutenticada('GET', `/v1/empresas/${empresaId}`);
    expect(respostaEmpresa.ok()).toBeTruthy();
    const respostaEmpresaJson = await respostaEmpresa.json();
    const empresa = respostaEmpresaJson.data ?? respostaEmpresaJson;
    const empresaPrincipal = empresa.empresaPrincipal ?? empresa.empresa_principal ?? empresa.principal;
    expect(empresaPrincipal).toBe(true);
    expect(empresa.ativo).toBe(true);

    const desativacao = await apiAutenticada('PUT', `/v1/empresas/${empresaId}`, {
      nomeFantasia: empresa.nomeFantasia,
      razaoSocial: empresa.razaoSocial,
      tipoEmpresa: empresa.tipoEmpresa,
      cnpj: empresa.cnpj,
      ativo: false,
      empresaPrincipal: true,
      versao: empresa.versao
    });
    expect(desativacao.status()).toBe(409);

    const transformacaoEmFilial = await apiAutenticada('PUT', `/v1/empresas/${empresaId}`, {
      nomeFantasia: empresa.nomeFantasia,
      razaoSocial: empresa.razaoSocial,
      tipoEmpresa: empresa.tipoEmpresa,
      cnpj: empresa.cnpj,
      ativo: empresa.ativo,
      empresaPrincipal: false,
      versao: empresa.versao
    });
    expect(transformacaoEmFilial.status()).toBe(409);

    const atualizacaoGenerica = await apiAutenticada('PUT', `/v1/empresas/${empresaId}/dados-gerais`, {
      versao: empresa.versao,
      empresa: {
        nomeFantasia: empresa.nomeFantasia,
        razaoSocial: empresa.razaoSocial,
        tipoEmpresa: empresa.tipoEmpresa,
        cnpj: empresa.cnpj,
        ativo: false,
        empresaPrincipal: true,
        versao: empresa.versao
      }
    });
    expect(atualizacaoGenerica.status()).toBe(409);

    const exclusao = await apiAutenticada('DELETE', `/v1/empresas/${empresaId}`);
    expect(exclusao.status()).toBe(403);
  });

  test('salva e relê configuração da empresa; restaura o valor inicial', { tag: ["@regression","@admin","@crud","@multiempresa","@write"] }, async ({ page }) => {
    await page.goto('/configuracoes/empresa');
    await expect(page.getByRole('button', { name: /Configurações/ }).first()).toBeVisible({ timeout: 30_000 });

    const leituraInicial = await solicitarApi(page, 'GET', CONFIGURACOES);
    const jsonInicial = await leituraInicial.json();
    expect(leituraInicial.ok()).toBeTruthy();
    const configuracoesIniciais = listaJson(jsonInicial);
    const atendimentoInicial = configuracoesIniciais.find((item: any) => item.secao === 'ATENDIMENTO');
    test.skip(!atendimentoInicial, 'A empresa não tem configuração ATENDIMENTO preexistente para exercício com restauração fiel.');
    const valorInicial = atendimentoInicial?.dados?.campoKmObrigatorio ?? false;

    try {
      await page.getByRole('button', { name: /Configurações/ }).first().click();
      const drawer = page.getByRole('dialog', { name: 'Configurações da empresa' });
      await expect(drawer).toBeVisible();
      const campoKm = drawer.getByRole('button', { name: 'Campo KM obrigatório' });
      await expect(campoKm).toHaveAttribute('aria-pressed', String(valorInicial));
      await campoKm.click();
      const respostaSalvar = page.waitForResponse(response =>
        new URL(response.url()).pathname.endsWith('/v1/configuracoes-complementares-empresa/ATENDIMENTO')
        && response.request().method() === 'PUT'
      );
      await drawer.getByRole('button', { name: /Salvar/ }).click();
      expect((await respostaSalvar).ok()).toBeTruthy();
      const leituraSalva = await solicitarApi(page, 'GET', CONFIGURACOES);
      expect(leituraSalva.ok()).toBeTruthy();
      const atendimentoSalvo = listaJson(await leituraSalva.json()).find((item: any) => item.secao === 'ATENDIMENTO');
      expect(atendimentoSalvo?.dados?.campoKmObrigatorio).toBe(!valorInicial);

      await page.reload();
      await expect(page.getByRole('button', { name: /Configurações/ }).first()).toBeVisible({ timeout: 30_000 });
      await page.getByRole('button', { name: /Configurações/ }).first().click();
      const drawerReaberto = page.getByRole('dialog', { name: 'Configurações da empresa' });
      await expect(drawerReaberto.getByRole('button', { name: 'Campo KM obrigatório' })).toHaveAttribute('aria-pressed', String(!valorInicial));
    } finally {
      const leituraAtual = await solicitarApi(page, 'GET', CONFIGURACOES);
      if (leituraAtual.ok()) {
        const atendimentoAtual = listaJson(await leituraAtual.json()).find((item: any) => item.secao === 'ATENDIMENTO');
        if (atendimentoAtual && atendimentoAtual.dados?.campoKmObrigatorio !== valorInicial) {
            const restauracao = await solicitarApi(page, 'PUT', `${CONFIGURACOES}/ATENDIMENTO`, {
                dados: { ...atendimentoAtual.dados, campoKmObrigatorio: valorInicial },
                versao: atendimentoAtual.versao
            });
            expect(restauracao.ok()).toBeTruthy();
            const leituraRestaurada = await solicitarApi(page, 'GET', CONFIGURACOES);
            const atendimentoRestaurado = listaJson(await leituraRestaurada.json()).find((item: any) => item.secao === 'ATENDIMENTO');
            expect(atendimentoRestaurado?.dados?.campoKmObrigatorio).toBe(valorInicial);
        }
      }
    }
  });

  test('salva o nome pela tela, confirma no PostgreSQL pela API e restaura o valor original', { tag: ["@regression","@admin","@crud","@business","@integration","@write"] }, async ({ page }) => {
    await page.goto('/configuracoes/empresa');
    await expect(page.getByRole('button', { name: /Configurações/ }).first()).toBeVisible({ timeout: 30_000 });
    const empresaId = await page.evaluate(() => {
      const valor = localStorage.getItem('tenantId');
      const convertido = valor ? JSON.parse(valor) : null;
      return Number(convertido && typeof convertido === 'object'
        ? convertido.id ?? convertido.tenantId ?? convertido.empresaId : convertido);
    });
    expect(Number.isSafeInteger(empresaId)).toBeTruthy();

    const leituraInicial = await solicitarApi(page, 'GET', `/v1/empresas/${empresaId}`);
    expect(leituraInicial.ok()).toBeTruthy();
    const corpoInicial = await leituraInicial.json();
    const original = corpoInicial.data ?? corpoInicial;
    const nomeOriginal = original.nomeFantasia;
    expect(typeof nomeOriginal).toBe('string');
    const nomeTeste = `TESTE_MVP_EMPRESA_${Date.now()}`;
    let deveRestaurar = false;

    try {
      const campoNome = page.getByRole('textbox', { name: /Nome fantasia/i });
      await expect(campoNome).toHaveValue(nomeOriginal);
      await campoNome.fill(nomeTeste);
      const respostaSalvar = page.waitForResponse(response =>
        new URL(response.url()).pathname.endsWith(`/v1/empresas/${empresaId}/dados-gerais`)
        && response.request().method() === 'PUT'
      );
      deveRestaurar = true;
      await page.locator('#btn-salvar-empresa').click();
      const resposta = await respostaSalvar;
      expect(resposta.ok()).toBeTruthy();

      const leituraSalva = await solicitarApi(page, 'GET', `/v1/empresas/${empresaId}`);
      expect(leituraSalva.ok()).toBeTruthy();
      const empresaSalvaJson = await leituraSalva.json();
      expect((empresaSalvaJson.data ?? empresaSalvaJson).nomeFantasia).toBe(nomeTeste);
    } finally {
      const leituraAtual = await solicitarApi(page, 'GET', `/v1/empresas/${empresaId}`);
      if (leituraAtual.ok()) {
        const corpoAtual = await leituraAtual.json();
        const atual = corpoAtual.data ?? corpoAtual;
        if (deveRestaurar && atual.nomeFantasia !== nomeOriginal) {
          const restauracao = await solicitarApi(page, 'PUT', `/v1/empresas/${empresaId}/dados-gerais`, {
            versao: atual.versao,
            empresa: {
              nomeFantasia: nomeOriginal,
              razaoSocial: original.razaoSocial,
              cnpj: original.cnpj,
              inscricaoEstadual: original.inscricaoEstadual,
              inscricaoMunicipal: original.inscricaoMunicipal,
              site: original.site,
              dataAbertura: original.dataAbertura,
              observacoes: original.observacoes,
              tipoEmpresa: original.tipoEmpresa,
              versao: atual.versao
            }
          });
          expect(restauracao.ok()).toBeTruthy();
          const leituraRestaurada = await solicitarApi(page, 'GET', `/v1/empresas/${empresaId}`);
          const corpoRestaurado = await leituraRestaurada.json();
          expect((corpoRestaurado.data ?? corpoRestaurado).nomeFantasia).toBe(nomeOriginal);
        }
      }
    }
  });

  test('mantém os campos principais utilizáveis em 320, 768 e 1440 pixels e por teclado', { tag: ["@regression","@admin","@forms","@a11y","@readonly"] }, async ({ page }) => {
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/configuracoes/empresa');
      await expect(page.getByRole('textbox', { name: /Nome fantasia/i })).toBeVisible({ timeout: 30_000 });
      await expect(page.getByRole('textbox', { name: /CPF ou CNPJ/i })).toBeVisible();
      const overflow = await page.locator('.nt-empresa').evaluate(element =>
        element.scrollWidth > element.clientWidth
      );
      expect(overflow, `Rolagem horizontal no formulário com viewport ${width}px`).toBeFalsy();
    }

    const nome = page.getByRole('textbox', { name: /Nome fantasia/i });
    await nome.focus();
    await expect(nome).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('input[list="tipos-empresa-sugestoes"]')).toBeFocused();
  });

  test('cria, consulta e exclui uma tag sintética da empresa', { tag: ["@regression","@admin","@crud","@integration","@multiempresa","@write"] }, async ({ page }) => {
    const identificador = `TESTE_MVP_EMPRESA_${Date.now()}`;
    let tagId: number | undefined;

    try {
      await page.goto('/configuracoes/empresa');
      await expect(page.getByRole('button', { name: /Configurações/ }).first()).toBeVisible({ timeout: 30_000 });
      await limparTagsSinteticas(page);
      await page.getByRole('button', { name: /Configurações/ }).first().click();
      const drawer = page.getByRole('dialog', { name: 'Configurações da empresa' });
      await drawer.getByRole('button', { name: 'Tags de itens' }).click();
      await drawer.getByRole('button', { name: 'Nova tag' }).click();
      const modal = page.getByRole('dialog', { name: 'Criação da tag' });
      await modal.getByLabel('Descrição').fill(identificador);
      await modal.getByRole('button', { name: 'Salvar' }).click();
      await expect(drawer.getByText(identificador, { exact: true })).toBeVisible();

      const listagem = await solicitarApi(page, 'GET', `/v1/itens-configuracao?grupo=${GRUPO_TAG}&busca=${encodeURIComponent(identificador)}`);
      const jsonTags = await listagem.json();
      expect(listagem.ok()).toBeTruthy();
      const tags = listaJson(jsonTags);
      const tag = tags.find((item: any) => item.descricao === identificador);
      expect(tag).toBeTruthy();
      tagId = tag.id;

      const respostaExcluir = page.waitForResponse(response =>
        new URL(response.url()).pathname.endsWith(`/v1/itens-configuracao/${tagId}`)
        && response.request().method() === 'DELETE'
      );
      await drawer.getByRole('button', { name: `Excluir tag ${identificador}` }).click();
      const confirmacao = page.getByRole('dialog', { name: 'Remover tag?' });
      await expect(confirmacao).toBeVisible();
      await confirmacao.getByRole('button', { name: 'Remover tag' }).click();
      expect((await respostaExcluir).ok()).toBeTruthy();
      await expect(drawer.getByText(identificador, { exact: true })).toHaveCount(0);
      tagId = undefined;

      const leituraFinal = await solicitarApi(page, 'GET', `/v1/itens-configuracao?grupo=${GRUPO_TAG}&busca=${encodeURIComponent(identificador)}`);
      expect(leituraFinal.ok()).toBeTruthy();
      const jsonFinal = await leituraFinal.json();
      const itensFinais = listaJson(jsonFinal);
      expect(itensFinais.some((item: any) => item.descricao === identificador)).toBeFalsy();
    } finally {
      await limparTagsSinteticas(page);
    }
  });
});
