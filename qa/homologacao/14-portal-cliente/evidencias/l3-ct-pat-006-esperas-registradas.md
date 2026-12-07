# CT-PAT-006 — Espera por aprovação/peças respaldada por registro

**Status: APROVADO.** A tela `Meus serviços` exibe uma espera somente quando o estado ativo da OS tem o registro de negócio correspondente. Etapas desconhecidas e esperas sem registro válido são omitidas.

## Critério verificável

- `AGUARDANDO_APROVACAO`: OS ativa e não entregue, com aprovação pendente não expirada ou proposta da revisão atual enviada, ainda sem decisão/resposta.
- `AGUARDANDO_PECAS`: OS ativa e não entregue, com item de produto aprovado pelo cliente, quantidade positiva e sem devolução.
- Empresa, cliente, veículo e OS devem corresponder ao vínculo ativo autenticado. A API não pode devolver dados internos ou itens não autorizados.
- A página autenticada deve mostrar cada estado registrado e omitir estados sem evidência persistida.

## Evidências

- API/DB: `PortalConviteIntegrationTest#etapaDeEsperaSoEExibidaQuandoHaRegistroAtivoDeAprovacaoOuPeca` — **1/1 passou**, PostgreSQL 16.16/Testcontainers, Flyway até V392. O cenário confirmou proposta atual pendente e item aprovado; omitiu aprovação expirada, status sem registro, status não mapeado, item ausente e registro de outra empresa. Também validou não autenticado (401), `Cache-Control: no-store` e ausência de campos internos na resposta.
- E2E autenticado: `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` — **1/1 passou** após o ajuste de texto da página; o método terminou em 99,91 s e o Maven em 1m43s. O fluxo autenticou no backend real, verificou as duas etapas e o diagnóstico permitido, conferiu a ausência de nota interna e validou 390/640 px sem overflow.
- Frontend: `npm run typecheck` e `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs` passaram. O teste Playwright construiu a aplicação Next isoladamente.
- Captura autenticada inspecionada: `evidencias/ui/portal-servicos-andamento-validado.png`.

## Aplicabilidade e resultado

Seções aplicáveis: 01–08, 11–12, 14–27, 30–32 e 36–42, para regra, autorização/isolamento, persistência, privacidade, UX e testes do estado de espera. Não aplicáveis a este controle: 09–10 (entrada de formulário/documentos), 13 (pesquisa/filtro), 28 (critério tipográfico específico), 29 (formulário/modal), 33 (meta de benchmark), 34 (provedor externo) e 35 (relatório/exportação). Os critérios excluídos são apenas deste controle.

**Resultado final:** CT-PAT-006 `APROVADO`; não houve regressão conhecida neste fluxo. O Portal permanece **NO-GO** para homologação integral, pois existem outros controles pendentes e bloqueados.
