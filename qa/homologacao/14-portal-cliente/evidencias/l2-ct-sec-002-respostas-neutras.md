# Evidência L2 — CT-SEC-002: respostas neutras

- **Data:** 07/12/2026 UTC.
- **Branch/base:** `neritech/master`, commit publicado `aded6698`.
- **Objetivo:** confirmar que login e recuperação não revelam pela resposta pública se um e-mail está cadastrado.
- **Critério de aceitação:** senha incorreta para e-mail existente e inexistente retorna HTTP 401, JSON e texto de UI idênticos, sem cookie/sessão. Recuperação para os mesmos casos retorna HTTP 202, JSON e texto de UI idênticos; somente a conta ativa pode gerar token e outbox.
- **Login:** Playwright submeteu a mesma senha incorreta para uma conta ativa sintética e um e-mail sem conta. Ambos receberam HTTP 401, JSON idêntico e mensagem visível “E-mail ou senha inválidos.”. Nenhum cookie `nt_portal_session` foi criado. PostgreSQL registrou uma tentativa por HMAC de e-mail e duas pelo HMAC de IP; o teste verificou a ausência de uma sessão.
- **Recuperação:** a UI e o BFF responderam HTTP 202 com JSON e mensagem visível idênticos para a conta ativa e o e-mail inexistente. PostgreSQL persistiu exatamente um token e um evento de outbox para a conta ativa; não houve evento para o e-mail inexistente. Os contadores foram um por e-mail e dois por IP.
- **Evidência visual:** `evidencias/ui/portal-login-resposta-neutra.png` registra a mensagem pública de login após tentativa com e-mail inexistente. A captura de recuperação existente em `evidencias/ui/portal-recuperacao-resposta-neutra.png` e o relatório CT-ID-018 foram reutilizados; o novo reteste revalidou ambos depois da correção do limite de recuperação.
- **Teste direcionado:** `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — **1 teste passou, 0 falhas/erros**. PostgreSQL 16/Testcontainers; Flyway 9.22.3 aplicou 35 migrations até V390. Maven: 96 s; suíte: 89,243 s; método: 53,178 s; inicialização Spring: 28,937 s; migrations: 3,083 s. `node --check` para os dois smoke scripts e `git diff --check` passaram.
- **Escopo do envio:** nenhum e-mail real foi enviado; validação de recuperação terminou na persistência DEV/Testcontainers do outbox cifrado. HML e PRD não foram acessados nem alterados.
- **Resultado:** CT-SEC-002 `APROVADO`; status, corpo JSON e mensagem de UI não distinguem conta existente de inexistente nos dois fluxos.
- **Seções aplicáveis:** 01–07 (rastreabilidade, regra e resultado); 17–23 e 25–27 (identidade, exposição de existência, API e persistência); 29, 34 e 36–42 (formulários, integração controlada, Playwright, dados sintéticos, evidência e checkpoint).
- **Não aplicáveis neste controle:** 08–16 (cadastros/regras automotivas não influenciam mensagens de identidade); 24 (permissões internas não participam da recuperação externa); 28 e 30–33 e 35 (layout responsivo, relatórios, documentos e performance não alteram o conteúdo neutro).
- **Matriz:** total **81/168 critérios aplicáveis aprovados, 87 pendentes, 2 não aplicáveis, 0 reprovados e 0 bloqueados** (170 controles canônicos). O Portal permanece NO-GO integral.
- **Próximo controle executável:** CT-SEC-003 — mutações sem origem/CSRF válido negadas.
