# Evidências — Venda direta

**Execução:** 03/12/2026. **Ambiente:** DEV compartilhado, Chromium e autenticação real.

## Playwright de interface — 3/3 cenários

`FrontEnd/tests/07-vendas/venda-direta.spec.ts` verifica a central e pesquisa. `FrontEnd/tests/07-vendas/venda-direta-detalhe.spec.ts` cobre estado 404, formulário vazio e detalhe visual/financeiro. Viewports: 1440, 768 e 320 px.

- Central do PDV: [1440](pdv-central-1440.png), [768](pdv-central-768.png), [320](pdv-central-320.png).
- Lista filtrada sem resultados: [1440](vendas-filtradas-1440.png), [768](vendas-filtradas-768.png), [320](vendas-filtradas-320.png).
- Detalhe indisponível por 404 real da API: [1440](detalhe-indisponivel-1440.png), [768](detalhe-indisponivel-768.png), [320](detalhe-indisponivel-320.png).
- Formulário vazio do usuário QA: [1440](formulario-vazio-1440.png), [768](formulario-vazio-768.png), [320](formulario-vazio-320.png).
- Detalhe financeiro visual: [1440](detalhe-financeiro-visual-1440.png), [768](detalhe-financeiro-visual-768.png), [320](detalhe-financeiro-visual-320.png).

A tela de detalhe autorizado nas últimas três capturas usa uma fixture visual Playwright com valores QA sintéticos; a API de detalhe foi interceptada apenas nesse cenário. A consulta de contas a receber foi enviada ao backend DEV real e retornou HTTP 200, sem títulos existentes para essa venda. Portanto, essas imagens comprovam layout, navegação e estado vazio, não uma venda autorizada persistida no tenant compartilhado. O cenário de erro verifica um HTTP 404 real. Nenhuma captura inclui registros reais de clientes.

Os cenários também verificaram foco e ativação por Enter no link/aba, rolagem horizontal da tabela com ArrowRight a 320 px e ausência de overflow horizontal no documento nos três viewports.

## Backend e PostgreSQL

`OrdemServicoTenantIntegrationTest` passou em PostgreSQL 16.16 isolado por Testcontainers com Flyway V385:

- `vendasDiretasFiltraPorTenantPeriodoClienteESituacaoEConfirmaTituloPersistido`: filtros, paginação, tenant, permissões, título e indicadores.
- `vendaDiretaEditaCalculaAutorizaBaixaGeraTituloEEstornaUmaVez`: criação e edição de rascunho, recálculo, permissões de preço/desconto, estoque, autorização, título, cancelamento, pagamento parcial e idempotência. Também confirma que usuário apenas PDV não consulta contas a receber e que `empresaId` forjado recebe 403.
- `comprovantesERelatorioPdfDaVendaDiretaRespeitamTenantPermissaoEConteudoPersistido`: comprovantes A4/bobina/termo LGPD e relatório PDF. Os PDFs foram abertos e tiveram texto extraído para verificar referência, cliente, produto e valores; permissões e isolamento foram verificados.

## Frontend

Karma/Chrome Headless: 7/7 testes focados — `pdv.routes.spec.ts` (1), `detalhe-venda.spec.ts` (4) e `venda-balcao.spec.ts` (2). Cobrem guards, título financeiro, resposta 403 sem valor inventado, processamento, bloqueio de clique duplicado, sucesso e erro. O Playwright também confirma nomes acessíveis nos campos de cliente, produto, vendedor, forma de recebimento, quantidade, preço e desconto.

Relatórios brutos, vídeos, traces, armazenamento de sessão e tokens ficam fora desta pasta e do Git.
