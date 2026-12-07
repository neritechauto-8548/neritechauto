# L3 — CT-AGD-007 a CT-AGD-009: contraproposta e aceite

## Escopo e regra

A equipe da oficina pode oferecer data e intervalo alternativos e deve escolher explicitamente até quando o cliente pode aceitar. A oferta não reserva horário. O cliente autenticado precisa aceitar a versão atual antes do vencimento para que a reserva seja criada. Não existe duração padrão ou TTL aprovado, portanto nenhum prazo é calculado automaticamente. Registros antigos sem prazo ficam indisponíveis ao cliente até a oficina reenviar uma proposta válida.

## Implementação

- V397 adiciona data e horários da contraproposta e preserva a associação da oferta aceita. V398 adiciona `contraproposta_expira_em` nullable, sem atribuir vencimento inventado às linhas existentes.
- A tela interna exige prazo explícito em horário de Brasília. A API rejeita prazo não futuro. Substituir uma oferta incrementa `versao` e não grava em `agd_agendamentos`.
- O BFF Portal exige sessão, vínculo ativo e mesma origem. A API deriva cliente/oficina do vínculo, bloqueia a solicitação e verifica versão e validade na transação.
- O Portal mostra o prazo em horário de Brasília e desabilita o aceite se a oferta não tiver prazo ou estiver vencida. Proposta vencida ou legada sem prazo recebe conflito e não altera a agenda.
- Aceite válido cria um compromisso `APP/AGENDADO` com `confirmado_cliente=true` na mesma transação; a versão já aceita não pode ser repetida.

## Resultado por controle

- **CT-AGD-007 — APROVADO:** API/DB confirmou que não existe reserva antes do aceite. O Portal autenticado mostrou a oferta e o prazo; após aceite real, mostrou data e intervalo reservados. PostgreSQL confirmou vínculo, canal, estado, vencimento e aceite do cliente.
- **CT-AGD-008 — APROVADO:** aceitar versão substituída retornou 409 sem reserva. Prazo de proposta já vencido foi recusado pela API com 422 sem alterar `AGUARDANDO`. Aceitar proposta cujo prazo venceu retornou 409, sem reserva e sem transição. Proposta legada sem vencimento também retornou 409 sem reserva; a oficina deve reenviá-la com prazo explícito.
- **CT-AGD-009 — APROVADO:** duas requisições simultâneas de aceite da mesma versão produziram uma resposta 200 e uma 409, com uma única reserva persistida.

## Evidências

- `PortalConviteIntegrationTest#clienteAceitaSomenteContrapropostaAtualEReservaSoDepoisDoAceite`, `#contrapropostaExpiradaNaoCriaReserva` e `#duasAceitacoesConcorrentesCriamUmaUnicaReserva`: 3/3; PostgreSQL 16.16/Testcontainers, Flyway V398; execução dos métodos 40,13 s, Maven 48,789 s. Cobrem versão substituída, vencimento, ausência de reserva, aceite/replay, escopo do tenant e concorrência.
- Após acrescentar asserções para prazo não futuro e linha legada sem deadline, os dois testes afetados passaram novamente 2/2; método 42,42 s, Maven 51,629 s. A proposta com deadline passado não saiu de `AGUARDANDO`; oferta expirada e oferta legada sem deadline não criaram reserva.
- `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout`: passou 1/1 com login Portal, Spring, Next e Chromium reais; método 105,2 s, Maven 1 min 49 s. A tela mostrou o prazo, o cliente aceitou pelo BFF e o banco confirmou a reserva associada.
- `PortalConviteIntegrationTest#playwrightEquipeConfirmaERecusaPedidosPortalNaAgendaInterna`: passou 1/1 com login interno, Spring, Angular e Chromium reais; método 126,6 s, Maven 2 min 10 s. A equipe confirmou, recusou e enviou contraproposta com prazo explícito; PostgreSQL confirmou que a oferta ainda não reservava horário.
- Spec Angular `solicitacoes.spec.ts`: 12/12. `PortalCliente/npm run typecheck`, `node --check` dos dois smokes Playwright e `git diff --check` passaram.
- Capturas inspecionadas: `evidencias/ui/portal-agendamento-contraproposta-pendente.png`, `evidencias/ui/portal-agendamento-contraproposta-aceita.png`, `evidencias/ui/portal-agendamento-pedido-contraproposta-real.png` e `evidencias/ui/portal-agenda-oficina-contraproposta-real.png`. Capturas não relacionadas foram restauradas ao baseline anterior aos testes.
- A inspeção anterior encontrou filtros sobrepostos a 1024 px na Agenda interna. A quebra em duas linhas entre 901 e 1100 px foi mantida; a captura de 1024 px não apresenta sobreposição nem toast cobrindo os pedidos.

## Estado e próxima etapa

Somente PostgreSQL efêmero/Testcontainers foi escrito. Não houve escrita persistente em DEV, HML ou PRD. **130/168 critérios aplicáveis aprovados, 37 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). O Portal permanece NO-GO integral. Próximo controle: CT-AGD-010 — reagendamento preserva a reserva atual até a nova confirmação.
