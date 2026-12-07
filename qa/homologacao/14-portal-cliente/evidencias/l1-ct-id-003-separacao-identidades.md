# CT-ID-003 — e-mail compartilhado não concede autoridade entre aplicativos

- Data: 2026-12-07 UTC; branch `neritech/master`.
- Critério: usar o mesmo e-mail em uma conta externa do Portal e em um usuário interno não transfere autoridade entre as sessões.

## Execução

- O teste cria uma conta Portal e um colaborador `ADMIN` com o mesmo e-mail, mas tenants separados. O navegador autentica a conta Portal pelo BFF e confirma que a resposta da sessão não expõe a credencial opaca.
- Com a credencial opaca Portal, a chamada autenticada a `GET /v1/clientes/{id}` no tenant interno retornou 403.
- Com o JWT interno associado ao mesmo e-mail, `GET /v1/portal/sessao` retornou 401.
- O JWT interno continuou autorizado em `GET /v1/clientes/{id}` no tenant correto, com resposta 200.
- Teste Playwright/integração: `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1/1 passou, 0 falhas/erros; teste 56,01 s; Maven 62 s. Inclui autenticação Spring, BFF/Next, Chromium e as chamadas API feitas pelo `APIRequestContext` do Playwright.
- Banco: PostgreSQL 16.16 efêmero via Testcontainers; Flyway V390. DEV persistente, HML e PRD não foram usados.

## Resultado

- **Status: APROVADO.** O teste comprova isolamento em ambas as direções e preserva a autoridade própria do usuário interno.

## Reuso da evidência — CT-ID-030

Em 07/12/2026, a evidência acima também foi vinculada a CT-ID-030: o objetivo e o critério são o mesmo isolamento de credenciais entre os dois aplicativos. Desde a execução original, `PortalSessionAuthenticationFilter` não mudou; a alteração posterior em `SecurityConfig` apenas permitiu o endpoint público de confirmação de e-mail e não altera a validação de `/v1/clientes/**` ou `/v1/portal/sessao`. O comportamento foi aprovado sem repetir o E2E.
