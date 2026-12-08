# L10 — CT-NOT-005 e CT-NOT-007, eventos e feed operacional

- **Data:** 08/12/2026 UTC.
- **Retomada:** checkpoint L9, `neritech/master` em `8dc78184`; CT-NOT-005 era o próximo controle pendente. Nenhum trabalho de outras telas foi incluído.
- **Escopo:** feed de notificações por vínculo, filtros, paginação, leitura, preferências globais da conta e produtores de agenda, orçamento, status da OS e entrega no pátio.

## Implementação

- Migration `V403__notificacoes_operacionais_portal.sql` cria persistência vinculada a `vinculos_portal`, finalidade validada, chave idempotente e índices de consulta.
- API autenticada `GET /v1/portal/notificacoes` aceita `page`, `size` e `lida`; `POST /v1/portal/notificacoes/{id}/ler` grava leitura idempotente. BFF exige cookie e vínculo ativo, valida filtros, normaliza resposta e responde `no-store`.
- Feed web inclui filtros Todas/Não lidas, leitura, estados de loading/vazio/erro e paginação anterior/próxima. Link de sino fica disponível no cabeçalho sem alterar os sete itens principais de navegação.
- Preferências PORTAL e EMAIL por finalidade são lidas na criação do evento. E-mail operacional entra na outbox com conteúdo cifrado e destinatário identificado por HMAC. O dispatcher verifica outra vez estado da conta/vínculo, e-mail atual e preferência EMAIL antes de enviar; preferência desligada depois da fila cancela a mensagem.
- Eventos reais conectados nesta rodada: confirmação/recusa/contraproposta de agenda; publicação de orçamento; status de serviço quando `notifica_cliente` está ativo; entrega física. O status da OS não usa o e-mail legado direto quando há vínculo Portal ativo, evitando contornar a preferência ou duplicar o canal; clientes sem vínculo preservam o comportamento legado.

## Evidências e resultados

- `PortalConviteIntegrationTest#notificacoesOperacionaisRespeitamCanaisIdempotenciaERevogacaoPorVinculo`: **1/1** passou, PostgreSQL 16 Testcontainers, Flyway V403. Cobriu feed por vínculo, canais separados, idempotência, leitura repetida, paginação em páginas de tamanho 1, leitura cruzada 404 e vínculo revogado 403 enquanto outro vínculo da conta continua ativo e legível.
- `PortalOutboxDispatcherIntegrationTest#emailOperacionalUsaPreferenciaERevalidaAntesDoDespacho`: **1/1** passou com SMTP local sintético. O e-mail chegou para preferência habilitada; MIME UTF-8 foi decodificado na asserção; payload persistido não expõe destinatário ou conteúdo. Após desabilitar EMAIL antes do segundo despacho, a outbox marcou o evento `CANCELADA` e não enviou a mensagem operacional.
- `PortalConviteIntegrationTest#statusProntoParaRetiradaPersistidoEExibidoSemRegistrarEntrega`: **1/1** passou após configurar status notificável e template EMAIL. O evento apareceu no feed para `SERVICO`, com PORTAL habilitado/EMAIL desabilitado; o `EmailSenderService` legado não foi chamado.
- Lote focal de regressão: cinco métodos de integração Portal mais seis testes de regra de itens de orçamento — **11/11** passaram, sem falha/erro/skip. Incluiu confirmação de agenda, publicação de orçamento, entrega idempotente e persistência de evento de retirada.
- `PortalConviteIntegrationTest#playwrightClienteAlteraPreferenciaOperacionalComAutenticacaoReal`: **1/1** passou (método 72,14 s; Maven 1m16s), login real no backend de teste, viewport 390 px, feed com eventos de orçamento e agenda, leitura persistida, filtro de não lidas e BFF `no-store`.
- `PortalCliente`: `npm run typecheck`, `npm run build` (Next.js 16.4.3, 44 páginas estáticas/rotas compiladas) e `node --check` do smoke Playwright passaram.
- Capturas Playwright geradas e revisadas visualmente: `ui/portal-notificacoes-operacionais-real.png` e `ui/portal-notificacoes-operacionais-mobile-390.png`. Feed está legível em desktop e mobile, sem overflow horizontal nos 390 px.
- Uma primeira execução do smoke visual encontrou dois eventos reais (agenda e orçamento) enquanto o teste esperava um; após confirmar os dados no fluxo de publicação, a fixture/assertion foi atualizada para testar os dois, sem alteração para ocultar o evento. Uma primeira asserção de SMTP comparava acentos sem decodificar quoted-printable; o teste passou a decodificar MIME completo e foi retestado.

## Decisão de homologação

- **CT-NOT-007: APROVADO.** O feed real por vínculo nega leitura após revogação e mantém o outro vínculo da mesma conta funcional; cruzar ID de notificação entre vínculos retorna 404.
- **CT-NOT-005: PENDENTE.** Os produtores e canais já ligados foram validados, mas a finalidade `MANUTENCAO` não possui, no SaaS atual, um evento de domínio verificável a partir do qual criar notificação. A documentação de histórico também declara que não materializa eventos de manutenção. Nenhuma notificação de manutenção foi inventada. O envio foi provado apenas com SMTP local de teste, não com provedor externo em HML.
- **Limites:** o teste usa PostgreSQL efêmero Testcontainers no profile de teste; não atualiza o PostgreSQL persistente do DEV. HML e PRD não foram acessados. Os controles de Design System e acessibilidade integral permanecem fora do escopo de CT-NOT-005/007.
- **Matriz:** 161/169 controles aplicáveis aprovados (95,3%), 7 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados (171 linhas de controle). Minha conta: 16/17 CT diretos aprovados (94,1%). RF/RN: 36/40 (90,0%); incluindo RNF: 36/44 (81,8%); regras: 17/19 (89,5%); Design System: 8/128 (6,3%); telas integrais: 0/7. Parecer DEV integral: **NO-GO**. HML/PRD: **não homologados**.

## Aplicabilidade da metodologia

As 42 seções foram avaliadas para o lote. Escopo, banco, API, regras, autenticação, vínculo, isolamento, UX, resposta responsiva, testes, evidências e commit aplicam-se; máscaras brasileiras, CRUD genérico, relatórios/exportação e tipografia não alterada não aplicam-se. A lista por seção e as justificativas estão em `aplicabilidade-l10-42-secoes.csv`.
