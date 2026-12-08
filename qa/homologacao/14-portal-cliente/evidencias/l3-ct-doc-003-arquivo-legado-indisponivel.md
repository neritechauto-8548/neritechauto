# CT-DOC-003 — Revisão legada sem PDF arquivado

**Status:** APROVADO

**Critério:** uma revisão sem o PDF-fonte arquivado não pode aparecer como documento disponível nem resultar em uma resposta de download bem-sucedida ou em PDF simulado.

## Execução

- No PostgreSQL 16/Testcontainers, a integração autenticada criou uma revisão de teste nº 999 copiando o snapshot de uma revisão publicada, sem criar uma linha em `propostas_orcamento_documentos`.
- A consulta de banco confirmou zero artefatos para essa revisão.
- O endpoint real `/v1/portal/documentos/revisoes/{id}/pdf` retornou 404 para o vínculo autorizado.
- No Playwright com sessão real, a revisão não apareceu na listagem. O BFF retornou 404 para o download e não enviou `application/pdf`; a chamada direta autenticada à API também retornou 404 sem MIME PDF.
- Comando: `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout' '-Dportal.playwright.enabled=true'`.
- Resultado: **1 teste aprovado, 0 falhas, 0 erros, 0 ignorados**; método 96,67 s, Maven 1 min 44 s. Flyway até V401; somente banco efêmero Testcontainers.

O cenário comprova que a ausência do arquivo é tratada como indisponibilidade real; nenhuma resposta foi inventada e nenhum dado foi escrito em DEV persistente, HML ou PRD.
