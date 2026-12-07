# CT-AGD-004 — Repetição idempotente do pedido

- **Data:** 07/12/2026
- **Critério:** repetir a mesma solicitação com a mesma chave idempotente e o mesmo conteúdo retorna o mesmo pedido e não duplica a persistência; reutilizar a chave com conteúdo diferente é recusado.
- **Implementação verificada:** migration V395 registra a chave e SHA-256 do payload por empresa, cliente, conta Portal e vínculo. A transação usa lock PostgreSQL por escopo/chave, lê replay antes de criar nova linha e mantém unicidade persistida.
- **Ambiente:** PostgreSQL 16.16/Testcontainers, Spring Boot, Next.js e Chromium; Flyway V395. Somente dados efêmeros de QA.

## Resultado

- API/DB: primeira chamada retornou HTTP 201 e `repetida=false`; replay com mesma chave/payload retornou HTTP 200, mesmo ID e `repetida=true`; payload diferente com a mesma chave retornou HTTP 409. PostgreSQL confirmou uma única linha em `agd_lista_espera` e um único registro de idempotência com hash válido.
- Playwright autenticado: o formulário criou o pedido pelo BFF; o teste verificou a chave UUID enviada pelo navegador, releitura na lista, replay BFF HTTP 200 com o mesmo ID e conflito HTTP 409 para conteúdo diferente.
- Validação direcionada `PortalConviteIntegrationTest#pedidoDeAgendamentoPorTurnoUsaAgendaSemReservarHorarioEIsolaVeiculo+repeticaoDaSolicitacaoDeAgendamentoEhIdempotente`: 2/2, sem falhas/erros; método 40,42 s, Maven 49,176 s. Os controles CT-AGD-001 a CT-AGD-003 também foram revalidados após V395.
- `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout`: 1/1, sem falhas/erros; método 101,9 s, Maven 1 min 46 s.
- Typecheck do Portal, `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs` e `git diff --check` passaram.
- Captura autenticada da solicitação: [`ui/portal-agendamento-pedido-real.png`](ui/portal-agendamento-pedido-real.png). Capturas não relacionadas foram restauradas ao baseline anterior.

**CT-AGD-004 APROVADO.** A matriz registra 125/168 critérios aplicáveis aprovados, 42 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados (170 controles). O Portal continua **NO-GO integral**. Próximo controle: CT-AGD-005 — confirmação real pela equipe da oficina.
