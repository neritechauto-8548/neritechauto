# CT-DOC-005 — Download depois da revogação do vínculo

**Status:** APROVADO

**Critério:** o documento fica disponível enquanto o vínculo está ativo e o acesso cessa depois da revogação, sem exigir encerramento da sessão da conta.

## Execução e resultado

- Com login real, o Playwright baixou o PDF publicado do vínculo ativo: HTTP 200, `application/pdf` e assinatura `%PDF-`.
- A chamada administrativa real alterou o vínculo para `REVOGADO`.
- A sessão da conta permaneceu válida, mas o BFF recusou o download do PDF com HTTP 403, sem MIME PDF nem assinatura de arquivo PDF. A API autenticada também recusou com HTTP 403.
- O executor usa a credencial do cookie HttpOnly da sessão recém-autenticada para validar a API pós-revogação. A primeira tentativa usou um token anterior já revogado pelo cenário de recuperação de senha e recebeu 401; após corrigir a credencial do teste, o reteste direcionado passou.
- Comando: `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout' '-Dportal.playwright.enabled=true'`.
- Resultado final: **1 teste aprovado, 0 falhas, 0 erros, 0 ignorados**; método 102,8 s, Maven 1 min 46 s. PostgreSQL 16/Testcontainers e Flyway até V401.
- `node --check` e `git diff --check` dos arquivos do controle passaram. Nenhum dado foi escrito em DEV persistente, HML ou PRD.
