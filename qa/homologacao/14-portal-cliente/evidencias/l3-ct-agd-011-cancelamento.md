# CT-AGD-011 — pedido de cancelamento separado do cancelamento efetivo

**Resultado: APROVADO em desenvolvimento isolado.** O cliente solicita o cancelamento, mas o compromisso permanece confirmado até uma resposta autenticada da oficina. A decisão fica no histórico do Portal.

## Critérios comprovados

- A solicitação exige sessão Portal e vínculo ativo, fica vinculada à empresa, cliente, veículo, conta e vínculo, e só aceita compromisso futuro `AGENDADO` ou `CONFIRMADO` do próprio escopo.
- A criação não altera o status nem libera o horário. Uma segunda solicitação pendente é recusada; solicitação de cancelamento e reagendamento não podem ficar simultaneamente abertos para o mesmo compromisso.
- A oficina consulta a fila com permissão de leitura da Agenda; somente usuário com permissão de edição pode confirmar ou recusar. A confirmação atualiza o compromisso para `CANCELADO` e resolve a solicitação na mesma transação. A recusa registra a decisão e mantém o compromisso ativo.
- Os caminhos internos legados de cancelamento também encerram o pedido Portal pendente; o cliente não fica com estado de solicitação incompatível com o compromisso.

## Implementação

- Migration V400 cria `agd_cancelamentos_portal`, com chaves compostas de empresa/cliente/veículo/agenda/vínculo/conta, estado, timestamps, versão, índice de uma solicitação aberta por compromisso e histórico retido.
- Backend expõe criação/listagem isolada para o Portal e fila/decisões da oficina com escopo tenant e autorização da Agenda.
- BFF aplica autenticação de sessão, validação de origem, vínculo e contrato. A tela do Portal mostra pedido pendente, confirmação/recusa e histórico. A tela Agenda lista o pedido e exige confirmação humana antes de cancelar ou manter o horário.
- A criação de reagendamento verifica pedido de cancelamento em aberto; a criação de cancelamento verifica reagendamento em aberto.

## Validação executada

- `bash scripts/dev/test-backend.sh -Dtest=PortalConviteIntegrationTest#pedidoDeCancelamentoPreservaCompromissoAteConfirmacaoDaOficina+recusaDoCancelamentoMantemCompromissoEPermiteNovoPedido+pedidoDeCancelamentoConflitaComReagendamentoEmAberto+cancelamentoInternoTambemEncerraPedidoPortalPendente+pedidoDeReagendamentoPreservaCompromissoEExigeVinculoAtivo+contrapropostaNaoReservaEAceiteConfirmaNovoCompromissoSemPerderAntigoEmFalha+confirmacaoDiretaDoHorarioPedidoCriaCompromissoEEncerraOAnteriorNaMesmaTransacao` — **7/7** em PostgreSQL 16/Testcontainers, Flyway até V400; inclui escopo, persistência e transações. O método de sincronização dos dois endpoints internos foi ampliado e retestado isoladamente, **1/1**.
- `CHROME_BIN=/usr/bin/chromium npx ng test --watch=false --browsers=ChromeHeadless --include=src/app/routes/cliente/solicitacoes/solicitacoes.spec.ts` — **16/16**, incluindo permissão e decisões da fila da Agenda.
- `PortalCliente/npm run typecheck` — passou.
- `bash scripts/dev/test-backend.sh -Dtest=PortalConviteIntegrationTest#playwrightClienteSolicitaReagendamentoECancelamentoComBackendReal -Dportal.playwright.enabled=true` — **Playwright 1/1**. Login real no Portal, aceite de reagendamento, pedido de cancelamento sem liberar o horário, decisão autenticada da oficina, histórico final e conferência no PostgreSQL efêmero.
- Captura final [portal-agendamento-reagendamento-real.png](ui/portal-agendamento-reagendamento-real.png) inspecionada: exibe o compromisso ativo após o reagendamento e o pedido cancelado com resposta da oficina no histórico do Portal.
- `git diff --check` e `node --check FrontEnd/playwright/portal-agendamento-reagendamento-smoke.cjs` passaram.

## Parecer e limites

- CT-AGD-011 aprovado. Matriz: **132/168 aplicáveis aprovados, 35 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). O Portal permanece **NO-GO integral**.
- V400 e todos os dados de prova foram usados somente em PostgreSQL Testcontainers. Não houve escrita persistente em DEV, HML ou PRD.
- Implementação publicada no commit `e5ac0a3b`, em `origin/neritech/master`. Próximo controle: CT-AGD-012 — estados “concluído” e “não compareceu” provenientes da oficina.
