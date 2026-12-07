# Evidência — autenticação real e primeira projeção do Portal

- **Data:** 07/12/2026 (UTC).
- **Branch/base:** `neritech/master`, código do Portal baseado em `14855ece` mais as alterações deste lote; SHA do commit será registrado no checkpoint após a publicação.
- **Ambiente:** Spring Boot de teste em porta aleatória + PostgreSQL 16 efêmero criado pelo Testcontainers; Next.js production build em `.next-portal-e2e`; Chromium `/usr/bin/chromium`; Playwright instalado no projeto FrontEnd. Nenhuma conexão ou escrita foi feita no PostgreSQL DEV/HML/PRD.
- **Conta:** fixture sintética criada no teste usando o fluxo de convite, ativação e vínculo; não foi criada sessão simulada nem substituído o backend por mock.
- **Comando:** `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true -Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout`.
- **Resultado final:** Surefire registrou o teste entre 02:09:29 e 02:10:15 UTC: 1 teste Playwright real-auth executado, 0 falhas, 0 erros, 0 skips (46,05 s de classe). Flyway aplicou V387/V388 no banco efêmero até V388. O build Next isolado de produção foi incluído e passou antes do navegador; `npm run typecheck` passou após as alterações finais.

## Verificações observadas

1. Abrir `/veiculos` sem sessão encaminha para `/login?next=/veiculos`; login retorna à rota pedida.
2. Tentativa BFF com `Origin: https://attacker.invalid` retorna 403 antes de chamar autenticação.
3. Login pela tela usa `/api/portal/login` → Spring Boot real; cookie `nt_portal_session` é `HttpOnly`, `Secure` e `SameSite=Lax`.
4. `GET /api/portal/sessao` retorna 200 com `Cache-Control: no-store`, a conta esperada e sem campo de credencial.
5. Início exibe contagem 1; a listagem autorizada exibe o único veículo fixture (placa `PW12345`) e página `1 de 1`.
6. `next=//attacker.invalid` permanece na origem do Portal e cai para `/inicio`.
7. Logout remove o cookie; `GET /api/portal/sessao` volta a 401 após revogação persistida pelo backend.
8. O log do teste não contém `MalformedJwtException`: o filtro JWT interno ignora `/v1/portal/**`, deixando a credencial opaca ser validada pelo serviço de sessão externo.

## Limite deste lote

A evidência cobre um vínculo e uma projeção de veículo. Não aprova isolamento UI entre duas oficinas, as demais telas, recuperação de conta, fluxos de orçamento, agenda, custódia, documentos ou regressão final. O banco DEV permanece em V386, sem migration.

Captura final: [portal-auth-real.png](ui/portal-auth-real.png).
