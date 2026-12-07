# CT-PAT-026 — status customizado sem mapeamento

- **Status:** APROVADO.
- **Critério verificável:** OS com código de status fora do mapa publicado pelo Portal não deve produzir etapa inventada nem vazar o código/nome interno. Uma OS com status mapeado continua aparecendo com sua etapa correta.
- **API/PostgreSQL:** `PortalConviteIntegrationTest#statusCustomizadoSemMapeamentoNaoInventaEtapaNoPortal` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 37,78 s, Maven 46,791 s. A fixture com `PAT26_CUSTOM` permaneceu persistida internamente, mas não entrou na projeção. A OS de controle apareceu como `PRONTO_RETIRADA`; API não retornou número, código ou nome do status customizado.
- **Playwright autenticado:** `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou 1/1 com sessão real, Spring, Next.js e Chromium; método 92,42 s, Maven 96 s. A resposta do BFF e o corpo da tela não continham o número da OS nem o nome do status customizado; as etapas conhecidas continuaram visíveis. Build isolado do Next executado pelo harness passou.
- **Evidência:** este relatório e as asserções da API/BFF/UI nos testes direcionados. Reutilizada a captura `evidencias/ui/portal-servicos-andamento-validado.png` de CT-PAT-025, pois CT-PAT-026 não altera a apresentação visual; artefatos sobrescritos pelo E2E foram restaurados.
- **Ambiente:** somente Testcontainers PostgreSQL efêmero; nenhuma escrita persistente em DEV/HML/PRD e sem migration.
