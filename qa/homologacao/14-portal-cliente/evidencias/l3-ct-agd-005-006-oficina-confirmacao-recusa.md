# L3 — CT-AGD-005 e CT-AGD-006: resposta da oficina

**Data:** 07/12/2026

**Branch/base:** `neritech/master`, base `d7419b62`; alterações ainda não publicadas nesta evidência.

**Ambiente:** Spring Boot e PostgreSQL 16.16 efêmero via Testcontainers; migration V396. Nenhuma gravação em DEV persistente, HML ou PRD.

## Critérios e resultados

- **CT-AGD-005 — APROVADO:** usuário interno autenticado lista somente solicitações de origem Portal da própria empresa. A confirmação cria um registro persistido em `agd_agendamentos` com canal `APP`, data e intervalo de horário escolhidos dentro do período solicitado; associa esse registro ao pedido e mostra o horário real no Portal. A reserva não é marcada como confirmada pelo cliente. Horário fora do período, tentativa em outra empresa e replay de pedido tratado não criam uma segunda reserva.
- **CT-AGD-006 — APROVADO:** a recusa autenticada muda o pedido para `RECUSADO`, aparece na tela interna e na consulta Portal, e não cria registro em `agd_agendamentos`. Repetição da recusa é conflito, sem nova mutação.

## Execução

- `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#oficinaConfirmaSolicitacaoPortalComHorarioRealEIsolamentoDoTenant'` — passou **1/1**; duração Maven 42,871 s. Cobriu isolamento por empresa, ausência de telefone/e-mail no DTO, intervalo inválido sem persistência, confirmação real, consulta Portal, conflito de replay e recusa sem agendamento.
- `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#playwrightEquipeConfirmaERecusaPedidosPortalNaAgendaInterna' '-Dportal.playwright.enabled=true'` — passou **1/1**; duração Maven 1 min 41 s. Chromium de sistema abriu o Angular em uma origem local permitida no contexto de teste, autenticou pela tela, confirmou e recusou dois pedidos e validou o estado final no PostgreSQL. A evidência visual foi inspecionada em `evidencias/ui/portal-agenda-oficina-confirmacao-real.png`.
- Testes unitários Angular do componente passaram **11/11** e o typecheck do Portal Next passou após a implementação. Não houve alteração de produção Angular/Next depois desses resultados; os ajustes subsequentes foram no harness de Playwright e nas fixtures.
- `git diff --check` passou.

## Implementação rastreada

API interna tenant-scoped sob permissões de leitura/edição da Agenda; DTO sem dados de contato; transição protegida por lock e atualização condicional; criação de compromisso pelo serviço de Agenda existente na mesma transação. Migration V396 acrescenta o estado `RECUSADO`. O Portal apresenta o horário efetivo e o estado de recusa sem sugerir uma reserva antes da confirmação.

## Situação da homologação

Após estes dois controles: **127/168 aplicáveis aprovados, 40 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral do Portal permanece **NO-GO**. Próximo controle: **CT-AGD-007 — aceite de contraproposta pelo cliente**.
