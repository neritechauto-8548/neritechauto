import { expect, test } from '@playwright/test';

test('mostra o estado vazio sem apresentar a fonte FIPE como licenciada', { tag: ['@regression', '@backoffice', '@catalogo'] }, async ({ page }) => {
  await page.route('http://localhost:8080/v1/backoffice/auth/me', route => route.fulfill({
    json: { id: 1, nome: 'Administradora de teste', email: 'admin@example.test', perfis: ['SUPERADMINISTRADOR'], permissoes: ['dashboard.visualizar', 'catalogo.visualizar'] },
  }));
  await page.route('http://localhost:8080/v1/backoffice/catalogo/resumo', route => route.fulfill({
    json: {
      tiposVeiculo: 3, marcas: 0, modelos: 0, versoes: 0, referenciasFipe: 0,
      imagensAprovadas: 0, importacoesComFalha: 0,
      fontes: [
        { codigo: 'IMPORTACAO_AUTORIZADA', nome: 'Importação autorizada', situacaoLicenca: 'PENDENTE', ativo: true },
        { codigo: 'PARALLELUM', nome: 'Parallelum FIPE (terceiro)', situacaoLicenca: 'PENDENTE', ativo: true },
      ],
    },
  }));
  await page.route('http://localhost:8080/v1/backoffice/catalogo/tipos', route => route.fulfill({
    json: [
      { id: 1, codigoFonte: 'cars', nome: 'Carros e utilitários leves', ativo: true },
      { id: 2, codigoFonte: 'motorcycles', nome: 'Motocicletas', ativo: true },
      { id: 3, codigoFonte: 'trucks', nome: 'Caminhões e ônibus', ativo: true },
    ],
  }));
  await page.route('http://localhost:8080/v1/backoffice/catalogo/marcas**', route => route.fulfill({
    json: { itens: [], pagina: 0, tamanho: 25, totalItens: 0, totalPaginas: 0 },
  }));

  await page.goto('/catalogo');

  await expect(page.getByRole('heading', { name: 'Catálogo automotivo' })).toBeVisible();
  await expect(page.getByText('Fonte externa aguardando validação de licença')).toBeVisible();
  await expect(page.getByText('Nenhuma marca importada')).toBeVisible();
});
