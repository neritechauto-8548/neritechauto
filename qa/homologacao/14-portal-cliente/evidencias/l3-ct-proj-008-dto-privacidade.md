# L3 — CT-PROJ-008: DTO sem dados internos do cliente e da oficina

- **Data:** 07/12/2026 UTC.
- **Branch/base:** `neritech/master`, após a evidência CT-PROJ-007.
- **Objetivo:** impedir que a projeção de veículos do Portal exponha CPF, observações internas ou identificação de funcionário comissionado.
- **Critério de aceitação:** canários persistidos em cliente, veículo e serviço comissionado continuam consultáveis no banco pela oficina, mas não aparecem como valores nem campos na API Portal, BFF ou DOM da conta autenticada do cliente.
- **Resultado esperado:** a projeção pública contém apenas atributos permitidos do veículo; informação interna continua restrita à oficina.

## Fonte e execução

- **Contrato:** `PortalVeiculoResumoResposta` e a consulta do serviço Portal usam campos explicitamente permitidos. O normalizador do BFF também recompõe um objeto estrito, descartando propriedades adicionais.
- **Teste integrado:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout' '-Dportal.playwright.enabled=true'` — resultado final **1 teste, 0 falhas, 0 erros**. O método levou 66,216 s; conjunto Surefire 102,987 s; Maven 1:52 min.
- **Ambiente:** Spring Boot real, sessão Portal autenticada, Chromium/Playwright, PostgreSQL 16.16/Testcontainers descartável e Flyway V400 (45 migrations; migração desta execução em 3,011 s). Nenhuma escrita em banco DEV persistente, HML ou PRD.
- **Dados de QA:** o teste gravou no cliente um CPF sintético e uma observação canário; no veículo, outra observação canário; e associou ao veículo/OS um funcionário e uma linha de serviço com comissão. Consultas PostgreSQL ao final confirmaram que os quatro valores e a associação existiam.
- **API direta:** a resposta autenticada de `GET /v1/portal/veiculos` não continha os valores canário nem os campos `cpf`, `observacoes`, `observacoesGerais`, `comissionado`, `comissionadoId` ou `comissionado_id`.
- **BFF:** o retorno de `/api/portal/veiculos` não continha nenhum dos quatro canários; cada veículo também foi verificado contra os nomes de propriedades internas.
- **Interface:** a jornada autenticada exibiu os veículos e recomendações públicas esperadas. O DOM foi verificado contra cada canário. Captura `evidencias/ui/portal-ct-proj-008-dados-internos-ausentes.png` inspecionada visualmente.
- **Reteste:** a primeira execução chegou à verificação direta da API após o logout, usando uma sessão já revogada, e falhou com 401. A causa estava na ordem do teste, não na projeção. A chamada foi movida para antes da jornada que revoga a sessão; o reteste integrado completo passou. Não houve alteração de código de produção.

## Aplicabilidade das 42 seções

- **Aplicáveis:** 01–07 (retomada, critério, matriz, contrato, validação e evidência); 11–12 e 14 (dados internos, projeção e tela do veículo); 17–27 (API, BFF, banco, isolamento, autorização e contrato); 30 e 32 (conteúdo e estado visível); 36–42 (integração, fixtures sintéticas, Playwright, reteste, captura, checkpoint e Git).
- **Não aplicáveis a este controle:** 08–10 (edição e regras de execução da oficina); 13 (busca/paginação); 15–16 (agenda/ordem não são alteradas); 28–29 e 31 (layout responsivo, tipografia e desempenho); 33–35 (integrações externas, relatórios e exportação). As telas/módulos correspondentes não foram alterados e não condicionam esta projeção.

## Homologação

**APROVADO** para CT-PROJ-008: os dados sensíveis sintéticos permaneceram no PostgreSQL e foram omitidos da API Portal, do BFF e da interface autenticada.

- **Matriz:** CT-PROJ-008 `APROVADO`.
- **Totais:** **140/168 critérios aplicáveis aprovados, 27 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral do Portal permanece NO-GO.
- **Próximo controle executável:** CT-DOC-001 — filtros de veículo, tipo, período e busca.
