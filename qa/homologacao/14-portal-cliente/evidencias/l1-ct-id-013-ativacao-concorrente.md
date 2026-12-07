# CT-ID-013 — ativação concorrente de convites

- Data: 2026-12-07 UTC; branch `neritech/master`.
- Critério: dois convites independentes para o mesmo endereço não criam mais de uma conta Portal nem dois vínculos ativos.

## Execução

- Duas empresas emitiram convites de ativação para clientes distintos com o mesmo e-mail, sem conta Portal preexistente.
- Chromium abriu os dois links em contextos de navegador isolados, confirmou o modo de ativação, preencheu formulários válidos e sincronizou o envio das duas requisições à rota BFF.
- Resultado HTTP do BFF: uma ativação 200 e uma rejeição 409. Apenas a conta vencedora recebeu sessão; a sessão da tentativa rejeitada permaneceu 401. O token foi removido do fragmento em ambos os contextos.
- PostgreSQL: uma conta para o e-mail, exatamente um evento `CONTA_ATIVADA`, um convite `CONSUMIDO` e o outro `EMITIDO`, um vínculo `ATIVO` e o outro `PENDENTE_ACEITE`.
- Teste `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout`: 1/1 passou, sem falhas/erros; tempo do teste 54,693 s, Maven 58,188 s. PostgreSQL 16.16 via Testcontainers; Flyway V390. DEV persistente, HML e PRD não foram usados.
- `PortalCliente/npm run typecheck`, `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs` e `git diff --check` passaram.
- Capturas: `evidencias/ui/portal-ativacao-concorrente-a.png` e `evidencias/ui/portal-ativacao-concorrente-b.png`.

## Observação de reteste

A primeira execução observou corretamente os códigos HTTP 200 e 409, mas falhou ao esperar texto interno específico do backend. O BFF substitui esse detalhe por uma mensagem pública neutra. A asserção foi ajustada para conferir a mensagem pública e o teste direcionado passou; não houve falha de comportamento da aplicação.

## Resultado

- **Status: APROVADO.** A disputa entre convites não duplica conta, auditoria ou vínculo ativo, e a requisição perdedora não autentica o navegador.
