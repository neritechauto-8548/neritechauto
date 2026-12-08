# CT-DOC-006 — MIME, nome, tamanho e hash do PDF

**Status:** APROVADO

**Critério:** a resposta do download e o artefato persistido usam MIME e nome seguros, com tamanho e hash consistentes com os bytes entregues.

## Verificações

- BFF autenticado retornou `application/pdf`, `no-store`, assinatura `%PDF-` e `Content-Disposition: attachment; filename="orcamento-versao-{revisaoId}.pdf"`.
- Playwright confirmou que os bytes do download coincidem byte a byte com o blob arquivado para a revisão publicada.
- PostgreSQL confirmou `mime_type=application/pdf`, nome armazenado no padrão seguro `orcamento-…-revisao-1.pdf`, tamanho igual a `octet_length(conteudo)`/comprimento dos bytes e SHA-256 recalculado igual ao hash armazenado.
- O trigger de imutabilidade impediu alteração do artefato após publicação.

## Execução

- Jornada: `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout' '-Dportal.playwright.enabled=true'`.
- Resultado: **1 teste aprovado, 0 falhas, 0 erros, 0 ignorados**; método 98,42 s, Maven 1 min 46 s. PostgreSQL 16/Testcontainers, Flyway até V401.
- `node --check` e `git diff --check` dos arquivos do controle passaram. Sem escrita em DEV persistente, HML ou PRD.

O PDF de referência e seu SHA-256 atualizado após esta jornada estão em `ui/portal-ct-doc-002-versao-original.pdf` e `l3-ct-doc-002-versao-original.md`.
