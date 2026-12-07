# CT-ORC-023 e CT-ORC-024 — decisões concorrentes

- Data: 2026-12-07 UTC; branch `neritech/master`; base do lote `3e691e33`.
- Ambiente: Spring Boot real em servidor efêmero de integração e PostgreSQL 16 Testcontainers. Flyway aplicou 35 migrations até V390; DEV persistente, HML e PRD não foram acessados.
- Execução: `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=false '-Dtest=PortalConviteIntegrationTest#decisoesPortalConcorrentesGeramUmaDecisaoPersistida+corridaEntrePortalELegadoPersisteUmaUnicaDecisaoEficaz'` — 2/2 testes aprovados, 0 falhas/erros; Maven 46,404 s, classe 38,78 s.

## CT-ORC-023 — APROVADO

- **Critério:** solicitações concorrentes para a mesma revisão não podem persistir mais de uma decisão.
- **Evidência:** duas requisições HTTP simultâneas com chaves de idempotência diferentes disputaram a mesma revisão Portal. Uma retornou HTTP 200; a outra recebeu HTTP 409. O banco contém uma decisão para a proposta e revisão, o estado final da proposta é `APROVADO` e o recibo retornado corresponde ao único registro persistido.

## CT-ORC-024 — APROVADO

- **Critério:** respostas concorrentes pelo Portal autenticado e pelo link legado deixam exatamente uma decisão eficaz.
- **Evidência:** requisições HTTP concorrentes foram enviadas pelos dois canais para uma proposta publicada. Exatamente uma retornou HTTP 200; a outra foi rejeitada com HTTP 400 ou 409. A soma dos registros nas tabelas de decisão Portal e resposta pública é 1. O estado final é `APROVADO`, e o detalhe autenticado do Portal apresenta a resposta efetiva do item.

## Observação separada de segurança

- O log de execução incluiu o caminho do endpoint público com o token efêmero de teste. O token não foi copiado para esta evidência nem para o repositório. O achado afeta CT-SEC-005 e foi registrado como próximo controle de correção; não altera o resultado individual de CT-ORC-023/024.
