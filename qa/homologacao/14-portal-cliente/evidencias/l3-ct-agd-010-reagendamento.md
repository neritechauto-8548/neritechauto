# CT-AGD-010 — reagendamento mantém o horário atual até a confirmação

**Resultado: APROVADO em DEV isolado.** Uma solicitação de reagendamento mantém o compromisso original ativo. A reserva só é substituída depois que a oficina confirma o horário exato pedido ou o cliente aceita uma contraproposta vigente.

## Regra e implementação

- A decisão D06 exige revisão da oficina; uma alternativa só se torna compromisso depois do aceite do cliente. A implementação não reserva a preferência nem a contraproposta antes do ponto de confirmação.
- V399 estende `agd_reagendamentos` com escopo por empresa, cliente, veículo, conta e vínculo Portal. Solicitações históricas recebem o estado `LEGADO`; registros novos são associados ao agendamento original.
- A API autentica o cliente e exige vínculo ativo. A fila da oficina exige permissão de leitura/edição da Agenda e restringe operações ao tenant autenticado.
- A criação do novo agendamento e a transição do original para `REAGENDADO` ocorrem na mesma transação, com lock da Agenda e conflito de horário verificado pelo serviço existente. Se a criação falhar, a transação mantém o horário anterior.
- O BFF normaliza e valida os contratos e protege as rotas de solicitação e aceite. A tela mostra o compromisso atual, motivo, proposta, prazo e estado; os avisos de resultado ficam na seção de reagendamentos.

## Validação

- PostgreSQL 16.16 descartável via Testcontainers e Flyway até V399. Os três testes `pedidoDeReagendamentoPreservaCompromissoEExigeVinculoAtivo`, `contrapropostaNaoReservaEAceiteConfirmaNovoCompromissoSemPerderAntigoEmFalha` e `confirmacaoDiretaDoHorarioPedidoCriaCompromissoEEncerraOAnteriorNaMesmaTransacao` passaram no mesmo conjunto. Cobriram vínculo e tenant, autenticação ausente, duplicidade, ausência de reserva enquanto pendente, conflito com rollback, aceite da versão vigente, criação de reserva substituta e confirmação direta com hora final explícita.
- Playwright `playwrightClienteSolicitaEAceitaReagendamentoComBackendReal` passou **1/1** em build isolado do Next 16.4.3 com Chromium, Spring e login real do Portal. O cliente solicitou a mudança, a oficina autenticada enviou contraproposta, o cliente aceitou na tela e o banco confirmou a substituição. A captura final foi inspecionada.
- `PortalCliente/npm run typecheck` passou após o ajuste visual. O teste Angular focado `solicitacoes.spec.ts` passou **14/14**; `git diff --check` e `node --check FrontEnd/playwright/portal-agendamento-reagendamento-smoke.cjs` passaram.
- O teste de conflito manteve o compromisso concorrente independente e verificou que o compromisso anterior foi liberado somente depois da confirmação.

## Evidência e parecer

- Captura autenticada: [portal-agendamento-reagendamento-real.png](../evidencias/ui/portal-agendamento-reagendamento-real.png).
- Implementação e testes: commit [`01078d6b`](https://github.com/neritechauto-8548/neritechauto/commit/01078d6b), publicado em `origin/neritech/master`.
- V399 foi aplicada somente no PostgreSQL Testcontainers. Nenhuma escrita persistente ocorreu em DEV, HML ou PRD.
- CT-AGD-010 aprovado. A matriz passa para **131/168 aplicáveis aprovados, 36 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). O Portal permanece **NO-GO integral**. Próximo controle: CT-AGD-011 — pedido de cancelamento distinto do cancelamento efetivo.
