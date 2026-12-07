# CT-ID-010 — consumo concorrente de convite

- Data: 2026-12-07 UTC; branch `neritech/master`.
- Critério: dois aceites simultâneos do mesmo convite resultam em uma única ativação efetiva.

## Execução

- Teste: `PortalConviteIntegrationTest#aceiteConcorrenteDoMesmoConviteConsomeUmaUnicaVez` enviou duas requisições HTTP concorrentes reais ao Spring com a mesma sessão Portal e o mesmo token.
- Resultado HTTP: uma resposta 204 e uma resposta de conflito/expiração (409/410); não houve dois aceites bem-sucedidos.
- Persistência PostgreSQL: convite `CONSUMIDO`, vínculo `ATIVO` com versão incrementada uma vez, um registro de auditoria `VINCULO_ACEITO` e uma única conta para o e-mail.
- Execução: `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=false '-Dtest=PortalConviteIntegrationTest#aceiteConcorrenteDoMesmoConviteConsomeUmaUnicaVez'` — 1/1 passou, 0 falhas/erros; teste 42,40 s, Maven 51,455 s.
- Banco: PostgreSQL 16.16 efêmero via Testcontainers; Flyway V390. DEV persistente, HML e PRD não foram usados.

## Resultado

- **Status: APROVADO.** O lock transacional e a condição de consumo do convite impedem duplicidade sob concorrência real.
