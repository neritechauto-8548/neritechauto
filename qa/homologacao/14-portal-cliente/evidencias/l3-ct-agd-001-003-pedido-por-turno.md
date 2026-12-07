# CT-AGD-001 a CT-AGD-003 — Pedido de agendamento por turno

- **Data:** 07/12/2026
- **Fonte funcional:** decisão 06 do Portal do Cliente 2.0; integrar com a agenda existente como solicitação de preferência, sem reservar automaticamente um horário.
- **Escopo:** tela Agendamentos do Portal, BFF, API autenticada e tabela `agd_lista_espera`.
- **Ambiente:** PostgreSQL 16.16 efêmero via Testcontainers, Spring Boot, Next.js e Chromium; Flyway até V394. Nenhuma escrita persistente em DEV/HML/PRD.

## Critérios e resultados

| Controle | Critério verificável | Resultado |
|---|---|---|
| CT-AGD-001 | Cliente autenticado envia veículo autorizado, serviço, data e turno manhã/tarde; pedido fica `AGUARDANDO` na lista de espera, aparece na tela e não cria reserva em `agd_agendamentos`. | **APROVADO.** API/DB verificou a linha persistida e a contagem de agendamentos permaneceu inalterada. Playwright autenticado enviou o formulário, confirmou HTTP 201 e encontrou o pedido na listagem BFF. |
| CT-AGD-002 | Uma data anterior ao dia corrente em `America/Sao_Paulo` é recusada sem persistência. | **APROVADO.** O teste de integração recebeu HTTP 422 para data passada; a asserção de persistência do caminho válido confirmou que somente o pedido válido foi inserido. |
| CT-AGD-003 | Um veículo de outro vínculo/cliente não pode ser usado pelo Portal atual. | **APROVADO.** O teste de integração recebeu HTTP 404 para veículo fora do escopo e a linha da oficina atual permaneceu associada ao veículo autorizado. |

## Execução e evidências

- `PortalConviteIntegrationTest#pedidoDeAgendamentoPorTurnoUsaAgendaSemReservarHorarioEIsolaVeiculo`: 1/1, sem falhas/erros; método 42,47 s, Maven 53,191 s. PostgreSQL/Testcontainers com migrations até V394.
- `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout`: 1/1, sem falhas/erros; método 104,2 s, Maven 1 min 53 s. O cenário autenticado envia a solicitação pela interface e verifica sua releitura pelo BFF.
- **Reteste após V395:** o teste de API/DB CT-AGD-001 a 003 foi executado de novo junto do CT-AGD-004, 2/2 sem falhas/erros em PostgreSQL/Testcontainers V395; o smoke autenticado também foi repetido após a inclusão da chave idempotente e passou 1/1. Detalhes em [`l3-ct-agd-004-idempotencia.md`](l3-ct-agd-004-idempotencia.md).
- Typecheck do Portal, `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs` e `git diff --check` passaram.
- Captura Playwright inspecionada: [`ui/portal-agendamento-pedido-real.png`](ui/portal-agendamento-pedido-real.png). As demais capturas geradas pelo smoke foram restauradas ao baseline anterior.
- A resposta pública da solicitação inclui apenas os dados necessários à tela; email, telefone e urgência não são expostos na listagem.

Os três controles estão aprovados individualmente. A homologação integral do Portal continua **NO-GO**; CT-AGD-004, idempotência de solicitações repetidas, é o próximo controle.
