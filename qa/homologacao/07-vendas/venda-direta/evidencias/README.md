# Evidências — Venda direta

**Data:** 2026-12-03. **Ambiente:** DEV compartilhado, autenticação real, navegador Chromium.

## Interface Playwright

`FrontEnd/tests/07-vendas/venda-direta.spec.ts`: 1/1 cenário aprovado. O cenário acessa `/pdv`, abre a listagem, confirma HTTP 200 e o parâmetro de pesquisa enviado à API, verifica o estado vazio e percorre as larguras 1440, 768 e 320 px. Em 320 px, abre a listagem com teclado. Também verifica que a largura do documento não excede o viewport e que o estado vazio permanece visível.

Capturas sanitizadas, sem registros de clientes:

- Central do PDV: [1440 px](pdv-central-1440.png), [768 px](pdv-central-768.png), [320 px](pdv-central-320.png).
- Listagem filtrada sem resultados: [1440 px](vendas-filtradas-1440.png), [768 px](vendas-filtradas-768.png), [320 px](vendas-filtradas-320.png).

## Backend e persistência

`OrdemServicoTenantIntegrationTest`: 2 métodos focados aprovados em PostgreSQL 16.16 isolado para testes, com as 30 migrations aplicadas até V385.

- `vendasDiretasFiltraPorTenantPeriodoClienteESituacaoEConfirmaTituloPersistido`: filtros por número/cliente/situação/período, paginação, isolamento de tenant, permissões, projeção de título e indicadores agregados sobre 25 registros.
- `vendaDiretaEditaCalculaAutorizaBaixaGeraTituloEEstornaUmaVez`: permissão granular de preço/desconto/margem, cliente opcional, isolamento de referências, persistência/recálculo de rascunho, saldo, título, autorização, cancelamento, pagamento parcial e idempotência.

## Guards do frontend

`pdv.routes.spec.ts`: 1/1 teste aprovado com Karma/Chrome Headless; verifica guard e permissões do catálogo em cada rota do PDV.

Relatórios brutos, vídeos, traces e armazenamento da sessão permanecem fora desta pasta para evitar persistir tokens, cookies ou cabeçalhos autenticados.
