# L3 — CT-AGD-012: status final vindo da Agenda interna

- **Data:** 07/12/2026.
- **Controle:** CT-AGD-012 / CA-AGD-03 / RN-PORT-AGD-002 e RF-PORT-AGD-003.
- **Fonte funcional:** decisão D06, consultada na página canônica “Portal do Cliente — jornada externa, contratos e evidência de aprovação” em 07/12/2026. D06 aprova consulta de próximos agendamentos e histórico, incluindo “concluído” e “não compareceu”, integrados à Agenda do SaaS.
- **Branch e base:** `neritech/master`, sobre o checkpoint CT-AGD-011; implementação `583e7def` publicada em `origin/neritech/master`.

## Resultado

**APROVADO** para CT-AGD-012 em DEV isolado. O Portal agora exibe a história de atendimentos que a oficina concluiu ou registrou como não comparecimento. Os estados vêm de `agd_agendamentos.status`; o Portal não possui ação para gravá-los.

## Implementação

- A consulta `GET /v1/portal/agendamentos/historico` exige sessão Portal e vínculo ativo, filtra por empresa e cliente e limita a projeção aos status `CONCLUIDO` e `NAO_COMPARECEU`.
- O resultado só inclui dados necessários à apresentação do agendamento e do veículo. Observações internas, problema relatado e identidade de quem atualizou não são selecionados nem serializados.
- O BFF repassa a credencial HttpOnly e o vínculo, valida estritamente a resposta e não acessa o banco diretamente.
- A tela “Agendamentos” apresenta a seção “Histórico de agendamentos”, com os estados rotulados pela oficina e sem botões de edição, cancelamento ou reagendamento.
- A lista de solicitações ligadas ao Portal também projeta os dois estados terminais a partir do registro real da Agenda, sem alterar o estado operacional da solicitação.
- Não foi necessária migration. O backend de produção aceita mudanças de estado somente pela rota interna de Agenda, protegida pela permissão `GERAL_AGENDAMENTO_EDITAR`.

## Evidências de execução

- **API/DB:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#portalRefleteConclusaoENaoComparecimentoDaAgendaSemPermitirGravacaoPeloCliente'` — **1/1 aprovado**, PostgreSQL 16.16/Testcontainers, Flyway V400 no container descartável. O teste verificou fonte interna, os dois status, payload Portal adulterado rejeitado sem persistência, credencial Portal sem acesso à escrita interna, vínculo sem sessão negado, outra oficina invisível e ausência de campos internos.
- **Playwright:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#playwrightClienteSolicitaReagendamentoECancelamentoComBackendReal' '-Dportal.playwright.enabled=true'` — **1/1 aprovado**. A execução autenticou um cliente real do fixture, consultou históricos gerados por ações internas da Agenda e confirmou as duas labels no navegador sem controles de edição. O mesmo fluxo repetiu reagendamento e cancelamento dos CT-AGD-010/011.
- **Build e tipos:** build de produção Next.js executado pelo E2E; `npm run typecheck` no `PortalCliente` aprovado.
- **Script e diff:** `node --check FrontEnd/playwright/portal-agendamento-reagendamento-smoke.cjs` e `git diff --check` aprovados.
- **Inspeção visual:** `evidencias/ui/portal-agendamento-reagendamento-real.png` mostra a nova seção, ambas as labels e cartões sem botões. Captura inspecionada após o Playwright.
- **Dados:** fixtures e migrations residiram somente em PostgreSQL 16/Testcontainers efêmero e foram descartadas ao final. Nenhuma escrita em DEV persistente, HML ou PRD.

## Publicação e continuidade

- Código publicado em `583e7def` (`feat(portal): expose appointment history from internal agenda`).
- A matriz passa a **133/168 controles aplicáveis aprovados, 34 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 CT totais). Homologação integral segue **NO-GO**.
- Próximo controle: **CT-PROJ-002 — isolamento entre oficinas A/B nas projeções do Portal**.
