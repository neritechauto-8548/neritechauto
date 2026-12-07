# CT-ORC-011, CT-ORC-016 e CT-ORC-028 — ciclo de revisão do orçamento

- Data: 2026-12-07 UTC; branch `neritech/master`.
- Banco: PostgreSQL 16 efêmero via Testcontainers. Flyway validou e aplicou as 35 migrations até V390. Nenhuma migration foi aplicada ao DEV persistente, HML ou PRD.
- Integração direcionada: `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#revisaoSubstitutaPreservaVersaoAnteriorEExigeNovaAutorizacao+respostaPublicaPermaneceVinculadaAoSnapshotEVisivelNoPortal'` — 2 testes, 0 falhas, 0 erros, 0 ignorados; Maven 1m33s. A execução validou snapshots e decisões imutáveis, token antigo inválido, ausência de resposta em revisão, rejeição de item de versão anterior, conteúdo alterado e nova autorização. A resposta pelo link público foi preservada por revisão e apresentada no Portal.
- Regressão direcionada do canal público: `bash scripts/dev/test-backend.sh '-Dtest=PropostaOrcamentoWorkflowIntegrationTest#propostaPublicaRegistraRespostaEConverteSomenteItensAprovadosUmaVez'` — 1 teste, 0 falhas, 0 erros, 0 ignorados; Maven 44,202s. A resposta parcial legada foi gravada uma vez na tabela de respostas imutáveis com resultado parcial, e a conversão da OS permaneceu correta.
- Playwright autenticado: `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1 teste, 0 falhas, 0 erros, 0 ignorados; Maven 54,332s (teste 50,24s). Login, lista/filtro, decisão autenticada, recibo, logout e acesso somente leitura à revisão foram exercitados com Spring real, Chromium e PostgreSQL Testcontainers.
- Captura revisada: `ui/portal-orcamento-em-revisao.png`. A página identifica “Em revisão pela oficina”, mantém a revisão e os itens visíveis, e não apresenta opção de aprovar ou registrar resposta.
- `cd FrontEnd && npm run build` — aprovado em 127,430s. Avisos existentes de `@import` Sass e orçamento de CSS em telas fora do escopo do Portal. `cd PortalCliente && npm run typecheck` — aprovado. `git diff --check` — aprovado.

## Resultado por controle

- **CT-ORC-011 — APROVADO:** item removido/substituído da revisão anterior foi recusado como HTTP 400 na decisão da revisão 2; nenhuma decisão foi gravada.
- **CT-ORC-016 — APROVADO:** ao iniciar revisão, o link público da versão anterior retornou HTTP 404 e nova resposta ao Portal na revisão substituída retornou HTTP 409.
- **CT-ORC-028 — APROVADO:** checksum e conteúdo da revisão 1 permaneceram iguais depois da edição; a revisão 2 apresentou novo item com estado PENDENTE e aceitou somente autorização que identificasse a revisão e o item atuais.

## Implementação relacionada

- Migration V390 adiciona `EM_REVISAO` e registra respostas legadas em tabela imutável relacionada à revisão, com backfill das respostas já existentes.
- Oficina pode iniciar edição de uma versão publicada, sem OS. O token anterior é invalidado, respostas de campos mutáveis são reiniciadas e o reenvio produz nova revisão/snapshot.
- O Portal expõe a revisão em andamento em modo somente leitura. Status de recusa é normalizado para `RECUSADO` no contrato do Portal.
- `PropostaOrcamentoRepository` serializa mudanças pelo lock pessimista da proposta. A edição/exclusão de propostas publicadas continua negada fora do estado de revisão.

## Limites

CT-ORC-014/015/017–020/023–024/026–027 e os demais lotes seguem pendentes. Esta evidência não aprova expiração, cancelamento, valores, corrida entre canais, comprovante consultável/PDF nem as demais telas do Portal.
