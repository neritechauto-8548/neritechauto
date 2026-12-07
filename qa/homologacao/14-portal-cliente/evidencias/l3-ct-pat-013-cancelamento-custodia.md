# CT-PAT-013 — cancelamento sob custódia preserva guarda

- **Status:** APROVADO.
- **Critério:** o cancelamento de atividade sem recepção física continua permitido. Depois que existe evento `RECEBIDA`, o cancelamento é recusado e não remove nem substitui a custódia; a saída só é encerrada pelo fluxo explícito de entrega real.
- **Implementação:** `PatioAtividadeService.cancelar` bloqueia a linha de pátio antes de consultar os eventos. Com `RECEBIDA` ou `ENTREGUE`, responde 409 e não altera atividade/eventos; a trava serializa a decisão com recepção e entrega concorrentes. A tela oculta “Cancelar atividade” durante a custódia e informa que é necessário registrar a entrega real.
- **Integração/API/DB:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#cancelamentoDeAtividadeComVeiculoRecebidoPreservaCustodia'` — 1/1 passou em PostgreSQL 16.16/Testcontainers, Flyway V394; método 45,56 s, Maven 1m05s. Recepção seguida de cancelamento retornou 409; atividade continuou `ATIVA`, `saida_real` nula e um evento `RECEBIDA` permaneceu; nenhum evento `CANCELADA`/`ENTREGUE` foi criado e a recepção continuou visível para a conta Portal autorizada. Uma segunda atividade sem recepção foi cancelada com sucesso e gerou o evento `CANCELADA`.
- **Componente Angular:** teste direcionado `PatioWorkspaceComponent` — 14/14 passou; novo caso valida a disponibilidade do cancelamento antes da recepção e sua indisponibilidade após custódia.
- **Build:** `npm run build` em `FrontEnd` passou em 71,177 s. Permanecem avisos Sass `@import` e orçamento de estilos em outras áreas; sem erros de compilação.
- **Ambiente:** Testcontainers efêmero; nenhuma escrita em DEV persistente, HML ou PRD. Não foi executado Playwright específico do SaaS/Pátio neste controle.
