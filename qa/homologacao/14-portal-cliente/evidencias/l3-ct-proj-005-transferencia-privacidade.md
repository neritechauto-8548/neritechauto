# L3 — CT-PROJ-005: transferência de proprietário preserva privacidade

- **Data:** 07/12/2026 UTC.
- **Branch/base:** `neritech/master`, após `e5044b31` (CT-PROJ-004).
- **Objetivo:** provar o efeito de uma transferência real de veículo no acesso Portal do proprietário anterior e do atual.
- **Critério de aceitação:** depois que um colaborador autorizado transfere o veículo, a propriedade atual e o histórico ficam persistidos; o vínculo ativo do novo proprietário lista o veículo, o vínculo ativo do antigo não o lista, e a resposta atual não revela dados identificadores do proprietário anterior.
- **Resultado esperado:** somente o cliente associado atualmente ao veículo recebe sua projeção Portal.

## Execução e resultado

- **Teste direcionado:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#aposTransferenciaVeiculoFicaVisivelSomenteAoProprietarioAtualDoPortal'` — **1 passou, 0 falhas/erros**, método 35,57 s; Maven 44,895 s.
- **Autenticação e transferência:** o teste criou duas contas/vínculos Portal ativos para dois clientes da mesma empresa; colaborador autenticado usou `PUT /v1/veiculos/{id}` para transferir o veículo do cliente anterior ao atual.
- **PostgreSQL 16/Testcontainers:** consulta confirmou `veiculos.cliente_id` igual ao novo proprietário e exatamente uma linha de `historico_proprietarios_veiculos` com cliente anterior e novo corretos.
- **API Portal:** com o vínculo atual, `GET /v1/portal/veiculos` retornou HTTP 200, total 1 e a placa transferida; a resposta não continha nome/e-mail do anterior nem campos de histórico. Usando a credencial e vínculo ainda ativos do proprietário anterior, o mesmo endpoint retornou HTTP 200 com total 0 e lista vazia.
- **Escopo de dados:** fixture e Flyway V400 foram executados somente no PostgreSQL descartável Testcontainers; nenhuma gravação ocorreu em DEV persistente, HML ou PRD.
- **Correção de produto:** nenhuma necessária; a projeção por empresa/cliente refletiu a propriedade persistida após a chamada de transferência.

## Aplicabilidade das 42 seções

- **Aplicáveis:** 01–07 (retomada, escopo, banco de teste, inventário e rastreabilidade); 09, 11–12 e 14 (dados de transferência, ação autenticada e ciclo de propriedade); 17–23 e 25–27 (transação, API, PostgreSQL, isolamento, autorização e privacidade); 30 e 32 (dados que chegam à tela); 36–42 (integração, dados sintéticos, teste, reuso, evidência, checkpoint e Git).
- **Não aplicáveis a este controle:** 08 (regras operacionais automotivas além da titularidade não foram alteradas); 10 e 13 (máscaras, filtros e listagens não definem a transferência); 15–16 (jornadas de outros módulos); 24 (nenhuma mudança de cargos/permissões); 28–29 (sem alteração de formulário/layout); 31 e 33 (desempenho/responsividade não são critérios deste controle); 34–35 (sem integração externa, relatório ou exportação).

## Homologação

**APROVADO** para CT-PROJ-005. A transferência efetiva atualiza o proprietário e persiste o histórico; a lista Portal passa ao vínculo atual e deixa de incluir o veículo para o vínculo anterior, sem expor dados pessoais antigos.

- **Matriz:** CT-PROJ-005 `APROVADO`.
- **Próximo controle:** CT-PROJ-006 — quilometragem padrão zero não prova medição.
