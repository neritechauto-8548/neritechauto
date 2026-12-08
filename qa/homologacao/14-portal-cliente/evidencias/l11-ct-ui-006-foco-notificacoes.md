# L11 — CT-UI-006: foco na rota de notificações

- **Data:** 08/12/2026 UTC.
- **Ambiente:** DEV sintético, autenticação real contra Spring Boot de teste e PostgreSQL 16.16/Testcontainers.
- **Alteração de teste:** `verifyKeyboardFocusOrder` passou a executar também em `/notificacoes`, depois de o smoke aguardar os dois eventos reais carregados. Assim, o percurso inclui os filtros e as ações “Marcar como lida”, além do shell autenticado.
- **Execução:** `PortalConviteIntegrationTest#playwrightClienteAlteraPreferenciaOperacionalComAutenticacaoReal` — 1 teste, 0 falhas, 0 erros, 0 skips; método 68,25 s e Maven 1m12s. A rota usou a mesma sessão real do cenário e dados persistidos no PostgreSQL efêmero. `node --check FrontEnd/playwright/portal-preferencias-real-smoke.cjs` passou.
- **Revisão visual:** capturas `ui/portal-notificacoes-operacionais-real.png` e `ui/portal-notificacoes-operacionais-mobile-390.png` foram atualizadas e inspecionadas; o indicador `:focus-visible` aparece no botão de leitura focado tanto em 1440 px quanto em 390 px. Não houve overflow horizontal em 390 px.
- **Limite e status:** `CT-UI-006` permanece **PENDENTE**. Esta execução não cobre teclado em diálogos/drawers, estados carregados de todas as telas nem interfaces auxiliares. Não representa uma auditoria WCAG completa nem aprovação integral do controle.
