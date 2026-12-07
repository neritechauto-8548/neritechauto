# CT-ID-002 — credencial inválida é negada

- Data: 2026-12-07 UTC; branch `neritech/master`.
- Critério: credencial inválida não autentica a conta nem cria uma sessão; a resposta não revela se o e-mail existe.

## Evidência

- API/DB: `PortalAuthIntegrationTest#credencialInvalidaPersisteContadoresMesmoComResposta401` retornou HTTP 401 para senha incorreta de conta ativa, persistiu os contadores de tentativa e manteve a consulta da sessão em HTTP 401.
- Navegador: `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout`, com `FrontEnd/playwright/portal-auth-real-smoke.cjs`, submeteu senha inválida à tela real. A interface exibiu mensagem neutra, permaneceu em `/login` e não criou cookie `nt_portal_session`; em seguida, a credencial válida autenticou, navegou pelo Portal e encerrou a sessão.
- Reteste Playwright: `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1/1 passou, sem falhas/erros; teste 49,40 s, Maven 53,312 s.
- Reteste direcionado API/DB: `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=false '-Dtest=PortalAuthIntegrationTest#credencialInvalidaPersisteContadoresMesmoComResposta401,PortalConviteIntegrationTest#contaExistenteAceitaMultiplosVinculosERevogacaoNaoAlteraOsDemais'` — 2/2 passaram; Maven 56,958 s. O caso de convite preserva a senha da conta existente, mas permanece pendente de fluxo equivalente no navegador.
- Banco de teste: PostgreSQL 16.16 efêmero via Testcontainers; Flyway V390. DEV persistente, HML e PRD não foram usados.
- Ajuste do próprio E2E: a primeira tentativa apontou seletor ambíguo por também capturar o anúncio de navegação do Next. O seletor foi restringido ao alerta `.alert-error` e o reteste completo passou; não houve defeito de autenticação.

## Resultado

- **Status: APROVADO** para CT-ID-002. O teste demonstra rejeição no backend e na interface, ausência de cookie/sessão, mensagem neutra e login válido subsequente.
