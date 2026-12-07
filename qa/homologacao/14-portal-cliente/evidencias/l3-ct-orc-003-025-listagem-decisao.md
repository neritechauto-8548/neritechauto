# CT-ORC-003 e CT-ORC-005 a CT-ORC-025 — listagem filtrada e decisões

- Data: 2026-12-07 UTC; branch `neritech/master`.
- Banco: PostgreSQL 16 via Testcontainers. Flyway aplicou V1–V16 e V372–V389 em bancos efêmeros. O banco DEV persistente não foi migrado nem recebeu dados deste teste.
- Typecheck Next.js: `cd PortalCliente && npm run typecheck` — aprovado, exit code 0.
- Integração da decisão e filtros: `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#decisaoPortalFicaVinculadaARevisaoAutoriaEChaveIdempotente+decisaoParcialExigeListaCompletaERespeitaDependenciaDePeca+recusaIntegralNaoAutorizaNemConverteProposta+orcamentosExigemVinculoAtivoOcultamRascunhosEIsolamClientes'` — 4 testes, 0 falhas, 0 erros, 0 ignorados; Maven 50,284 s.
- Reteste direcionado após acrescentar valor de decisão inválido: `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#decisaoParcialExigeListaCompletaERespeitaDependenciaDePeca'` — 1 teste, 0 falhas, 0 erros, 0 ignorados; Maven 41,762 s. O contrato rejeita decisão inválida com HTTP 422; o teste confirma ausência de decisão persistida após as entradas inválidas.
- Fluxo Chromium autenticado: `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1 teste, 0 falhas, 0 erros, 0 ignorados; Maven 52,427 s. Build de produção Next isolado, autenticação pelo backend, filtro de status e busca por placa, navegação ao detalhe, aprovação, recibo e logout revogado.
- Um primeiro reteste Playwright apontou apenas seletor ambíguo (rótulo também existia na opção do filtro). O seletor passou a mirar `.portal-quote-status-aguardando` e o fluxo completo subsequente passou. A asserção invalidada para HTTP 400 foi ajustada ao 422 efetivamente observado; o teste direcionado seguinte passou.

## Controles aprovados nesta etapa

- **CT-ORC-003:** busca e status no navegador; filtros, status inválido e duas páginas com tamanho 1 na integração.
- **CT-ORC-005:** aprovação integral autenticada persistiu proposta e item como aprovados.
- **CT-ORC-006:** decisão parcial aprovou serviço, recusou peça e persistiu motivo.
- **CT-ORC-007:** recusa integral persistiu REJEITADO e não autorizou nem criou OS.
- **CT-ORC-008:** peça aprovada sem serviço pai aprovado foi recusada em HTTP 422 sem persistência.
- **CT-ORC-009:** lista incompleta foi recusada; nenhuma decisão parcial foi gravada.
- **CT-ORC-010:** ID de item repetido foi recusado; nenhuma decisão foi gravada.
- **CT-ORC-012:** decisão ausente foi recusada em HTTP 400 e valor inválido em HTTP 422; os cenários negativos não produziram registro de decisão.
- **CT-ORC-013:** número de revisão obsoleto recebeu HTTP 409 antes da decisão válida.
- **CT-ORC-021:** repetição sequencial com mesma chave e payload devolveu o mesmo recibo e `repetida=true`, mantendo um único registro.
- **CT-ORC-022:** mesma chave com payload divergente recebeu HTTP 409 e não criou outro registro.
- **CT-ORC-025:** resposta registrou nome/e-mail da conta e vínculo/sessão ativos; campos document/IP permaneceram vazios.

## Limites mantidos

Continuam pendentes versionamento explícito e edição de revisão, cancelamento/expiração e substituição, sincronização concorrente entre canais, integridade monetária, comprovante consultável/PDF, termos de pagamento e demais telas do Portal. A aprovação dos controles acima não aprova esses requisitos. Capturas atualizadas: `ui/portal-auth-real.png` e `ui/portal-orcamentos-real.png`.
