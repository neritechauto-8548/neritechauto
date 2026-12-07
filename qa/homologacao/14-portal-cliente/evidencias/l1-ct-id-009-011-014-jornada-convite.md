# CT-ID-009, CT-ID-011 e CT-ID-014 — jornada de convite

- Data: 2026-12-07 UTC; branch `neritech/master`.
- Escopo: abertura do link sem consumo, aceite de convite por conta existente e rejeição de identidade diferente.

## Implementação

- A página `/convite` lê o token do fragmento do link no navegador e o remove imediatamente da barra de endereço/histórico. O backend nunca recebe o token em um GET de página ou URL de rota.
- O BFF valida token, origem, modo e formato da resposta sem expor credencial. Para novo usuário, apresenta ativação e só então emite cookie HttpOnly; para conta existente, autentica e encaminha o aceite à API com credencial mantida no cookie.
- Se a conta autenticada não for a destinatária, a API nega o aceite. A interface permite encerrar essa sessão e tentar com outra conta.

## Execução e resultados

- PostgreSQL 16.16 efêmero/Testcontainers; Flyway V390. DEV persistente, HML e PRD não foram acessados.
- API/DB: `PortalConviteIntegrationTest#contaExistenteAceitaMultiplosVinculosERevogacaoNaoAlteraOsDemais` comprovou 403 para identidade diferente, convite ainda `EMITIDO`, aceite com identidade destinatária e hash da senha byte a byte inalterado.
- Navegador: `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` abriu `/convite#token=…`, confirmou que o formulário de autenticação apareceu e que o fragmento foi removido, tentou a conta errada e recebeu a mensagem neutra, encerrou a sessão e aceitou com a conta destinatária. A mesma chave de convite funcionou depois da tentativa negada; a consulta final ao PostgreSQL confirmou estado `CONSUMIDO` apenas após o aceite correto. A sessão autenticada retornada corresponde ao e-mail convidado.
- Reteste Playwright: `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1/1 passou, sem falhas/erros; teste 54,48 s, Maven 58,096 s. Incluiu build Next isolado e Chromium.
- TypeScript: `PortalCliente/npm run typecheck` passou. `FrontEnd/node --check playwright/portal-auth-real-smoke.cjs` e `git diff --check` passaram.
- O primeiro E2E da nova jornada expirou aguardando a navegação final; foi acrescentada sincronização explícita às respostas BFF de login e aceite para diagnosticar o estado, e o reteste completo passou.
- Captura do estado negativo de identidade diferente: `evidencias/ui/portal-convite-identidade-real.png`.

## Resultado

- **CT-ID-009: APROVADO.** A abertura/validação do link mostra o modo adequado sem consumir o convite; ele segue utilizável até a ação autenticada.
- **CT-ID-011: APROVADO.** A conta existente aceita autenticada e mantém o hash da senha existente.
- **CT-ID-014: APROVADO.** Outra identidade recebe 403 e não consome o convite; somente o e-mail destinatário completa o aceite.
- Ativação visual de uma conta nova foi implementada, mas esta execução não cobre esse caminho; controles que exigem essa prova permanecem independentes.
