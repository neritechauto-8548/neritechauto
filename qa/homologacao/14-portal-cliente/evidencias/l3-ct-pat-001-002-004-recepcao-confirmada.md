# CT-PAT-001, CT-PAT-002 e CT-PAT-004 — Recepção física do veículo

**Data:** 07/12/2026
**Escopo:** registrar e consultar recepção física confirmada de veículo no Portal do Cliente.
**Ambiente:** backend Spring Boot de teste, autenticação Portal/interna real e PostgreSQL 16.16 efêmero via Testcontainers; migrations Flyway até V391. Nenhum dado ou configuração de HML/PRD foi usado.

## Critérios e resultados independentes

| Controle | Critério verificável | Resultado |
|---|---|---|
| CT-PAT-001 | Após colaborador autorizado registrar recepção, o histórico do veículo autenticado exibe a marcação temporal persistida. | **APROVADO** — `recepcaoFisicaNaoUsaEntradaPlanejadaEPortalExibeSomenteEventoConfirmado` confirmou evento `RECEBIDA` no PostgreSQL e o mesmo instante no endpoint do Portal. O Playwright autenticado também abriu `/veiculos/{id}` e mostrou “Chegadas confirmadas” / “Veículo recebido pela oficina”. |
| CT-PAT-002 | `data_entrada` futura ou outra previsão, sem evento de recepção, não aparece como chegada confirmada. | **APROVADO** — a atividade criada com `dataEntrada` futura inicialmente retornou zero recepções; após o registro, o instante real foi diferente da data planejada. |
| CT-PAT-004 | Atividade de pátio criada sem OS permanece sem associação e não gera número de OS no retorno do Portal. | **APROVADO** — o mesmo teste confirmou `ordem_servico_id IS NULL`, nenhuma OS criada para o veículo e ausência de `numeroOS`, `ordemServicoId` ou dados de OS na resposta do Portal. |

## Testes e evidências

- `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#recepcaoFisicaNaoUsaEntradaPlanejadaEPortalExibeSomenteEventoConfirmado'` — 1/1 passou; teste 39,51 s, Maven 46,800 s; Flyway aplicou V391 em 3,002 s.
- `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1/1 passou; método 98,03 s, Maven 1m42s. Login real, vínculo ativo, navegação para o histórico e captura executados pelo Playwright.
- `PortalCliente npm run typecheck` e `PORTAL_E2E_ISOLATED_BUILD=true npm run build` passaram; a rota de histórico foi compilada. `npm run build -- --configuration development` Angular passou após a alteração do fluxo do pátio.
- Captura Playwright revisada: [`ui/portal-patio-recepcao-real.png`](ui/portal-patio-recepcao-real.png), 1280×720. Mostra veículo sintético, texto da recepção e instante confirmado.

## Implementação relacionada

- Evento físico idempotente `RECEBIDA`, persistido em `patio_atividade_eventos`; a data prevista é mantida separada.
- Ação interna requer ADMIN ou `OS_EDITAR`; sessão Portal precisa de vínculo ativo e veículo vinculado ao cliente/empresa corretos.
- Histórico do Portal retorna somente identidade básica do veículo e instantes confirmados; resposta com `Cache-Control: no-store`. Não expõe datas planejadas, observações internas, identificadores internos ou OS.
- Não houve backfill de atividades históricas: `data_entrada` editável não comprova chegada física.

## Aplicabilidade do catálogo de 42 seções

- **Aplicáveis:** 01–08, 11–12, 14–27, 29–32 e 36–42, por cobrirem escopo, regra operacional, ação, ciclo de vida, integração Portal/SaaS, persistência, autorização/isolamento, apresentação, acessibilidade básica, automação e evidência.
- **Não aplicáveis a estes controles:** 09–10 (não há formulário de campos ou documentos), 13 (histórico sem pesquisa/filtro), 28 (não há critério tipográfico específico), 33 (sem alegação de benchmark de carga neste lote), 34 (nenhum provedor externo), 35 (sem relatório/exportação).
