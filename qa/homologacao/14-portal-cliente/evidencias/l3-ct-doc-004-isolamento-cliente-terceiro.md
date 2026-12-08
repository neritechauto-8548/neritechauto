# CT-DOC-004 — Isolamento de documentos de outro cliente

**Status:** APROVADO

**Critério:** um cliente não acessa documentos de outro cliente da mesma empresa, mesmo quando o PDF existe e está publicado.

## Fixture e resultado

- A jornada criou um segundo cliente no mesmo tenant, sem vínculo Portal, e um veículo associado a esse cliente.
- Uma credencial interna válida da mesma oficina publicou um orçamento para o segundo cliente. PostgreSQL confirmou um artefato `ORCAMENTO_PUBLICADO` não vazio ligado à revisão.
- Com autenticação real do primeiro cliente, a listagem não continha o identificador da revisão do segundo cliente.
- Download autenticado no BFF e no endpoint real da API retornou 404; nenhum dos dois retornou MIME `application/pdf`.
- A jornada manteve também os cenários existentes de isolamento entre oficinas e de conteúdo sem artefato legado.

## Execução

- Comando: `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout' '-Dportal.playwright.enabled=true'`.
- Resultado: **1 teste aprovado, 0 falhas, 0 erros, 0 ignorados**; método 104,7 s, Maven 1 min 52 s. PostgreSQL 16/Testcontainers e Flyway até V401.
- `node --check` no executor Playwright e `git diff --check` dos arquivos deste controle passaram.
- Dados foram criados apenas no PostgreSQL efêmero Testcontainers. Nenhum dado de DEV persistente, HML ou PRD foi alterado.
