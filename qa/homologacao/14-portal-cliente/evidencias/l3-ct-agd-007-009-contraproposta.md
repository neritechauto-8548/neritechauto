# L3 — CT-AGD-007 a CT-AGD-009: contraproposta e aceite

## Escopo e decisão

A equipe da oficina pode oferecer uma data e um intervalo alternativos. Essa oferta não reserva horário. O cliente autenticado precisa aceitar a versão atual antes da criação da reserva. Uma proposta substituída não pode ser aceita por uma tela antiga, e aceites concorrentes não podem criar reservas duplicadas. Não foi encontrada regra aprovada de validade por tempo; o controle de obsolescência usa a versão persistida da proposta, sem inventar prazo.

## Implementação

- V397 acrescenta data e horários da contraproposta, mantém o histórico da oferta aceita e limita o estado a um conjunto coerente de campos.
- A interface interna permite enviar e atualizar a oferta. A transição para `CONTRAPROPOSTO` incrementa `versao` e não grava em `agd_agendamentos`.
- O BFF Portal exige sessão, vínculo ativo, mesma origem, ID e versão válidos. A API obtém o cliente/oficina do vínculo, bloqueia a solicitação, compara a versão e chama a regra existente de Agenda na mesma transação.
- O aceite cria um compromisso `APP/AGENDADO` com `confirmado_cliente=true`; a solicitação e a reserva são associadas na mesma transação. A versão já aceita não pode ser repetida.
- A oficina/cliente de outro tenant não consegue ler, propor ou aceitar a solicitação. O aceite não aceita datas/horários arbitrários enviados pelo navegador.

## Resultado por controle

- **CT-AGD-007 — APROVADO:** API/DB confirmou que nenhuma reserva existe antes do aceite. O Portal autenticado exibiu a opção e, após o clique real, mostrou a data e o intervalo reservados. PostgreSQL confirmou o vínculo, canal, estado e aceite do cliente.
- **CT-AGD-008 — APROVADO para proposta obsoleta:** a oficina substituiu a versão 1 pela versão 2; aceitar a versão 1 retornou 409 e não criou reserva. A versão 2 pôde ser aceita. A política não define expiração temporal, então não foi inventada uma duração nem um job de expiração.
- **CT-AGD-009 — APROVADO:** duas requisições simultâneas de aceite da mesma versão produziram uma resposta 200 e uma 409, com uma única reserva persistida.

## Evidências

- `PortalConviteIntegrationTest#clienteAceitaSomenteContrapropostaAtualEReservaSoDepoisDoAceite`: 1/1; PostgreSQL 16.16/Testcontainers; migrações Flyway até V397. Abrange substituição de versão, conflito obsoleto, aceite, replay, escopo de tenant e ausência de autenticação.
- `PortalConviteIntegrationTest#duasAceitacoesConcorrentesCriamUmaUnicaReserva`: 1/1; PostgreSQL 16.16/Testcontainers; barreira concorrente real, resultado 200/409 e contagem final de uma reserva.
- `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout`: passou 1/1 em Playwright com login Portal, backend e PostgreSQL reais; o cliente viu e aceitou a contraproposta pelo BFF.
- `PortalConviteIntegrationTest#playwrightEquipeConfirmaERecusaPedidosPortalNaAgendaInterna`: passou 1/1 em Playwright com login interno real; a equipe confirmou um pedido, recusou outro e enviou contraproposta pela tela Angular. PostgreSQL confirmou que a oferta ficou sem reserva.
- A execução focada conjunta percorreu os quatro testes de API/concorrência e Playwright; três passaram e o E2E da oficina não encontrou a resposta HTTP por um seletor global de formulário. O teste foi corrigido para escopar o botão ao diálogo de confirmação e verificar a validade dos campos antes do envio; a repetição isolada do E2E passou (1/1, teste 78,754 s; classe 115,9 s; Maven 2 min 01 s). O relatório final Surefire registra PASS para essa execução isolada.
- A spec Angular de solicitações passou 12/12. `PortalCliente` typecheck, sintaxe dos dois smokes e `git diff --check` passaram.
- A API rejeitou uma oferta para o mesmo dia iniciando às 00:00 com HTTP 422, sem criar reserva; o aceite rejeita propostas cujo início já passou. Não há duração mínima de negócio nem teto de oito horas: o teste persistiu uma oferta de cinco minutos e, no cenário concorrente, um agendamento de nove horas. O limite técnico é de um minuto, pois a Agenda armazena duração em minutos inteiros.
- Após remover esses limites sem fonte de negócio, o reteste dos dois cenários API/DB passou 2/2 em 42,228 s (Maven), PostgreSQL 16.16/Testcontainers e Flyway até V397.
- Capturas inspecionadas: `evidencias/ui/portal-agendamento-contraproposta-pendente.png`, `evidencias/ui/portal-agendamento-contraproposta-aceita.png`, `evidencias/ui/portal-agendamento-pedido-contraproposta-real.png` e `evidencias/ui/portal-agenda-oficina-contraproposta-real.png`.
- A inspeção visual encontrou filtros sobrepostos em 1024 px na agenda interna. O filtro agora quebra para uma segunda linha entre 901 e 1100 px; a captura final Playwright confirma leitura sem sobreposição nem toasts cobrindo os pedidos.

## Ambiente e próxima etapa

Somente o banco PostgreSQL efêmero/Testcontainers foi escrito. Não houve escrita em DEV persistente, HML ou PRD. **130/168 critérios aplicáveis aprovados, 37 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). O Portal permanece NO-GO integral. Próximo controle: CT-AGD-010 — reagendamento preserva a reserva atual até a nova confirmação.
