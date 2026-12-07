# CT-ID-018 a CT-ID-021 — recuperação de acesso

- Data: 2026-12-07 UTC; branch `neritech/master`.
- Implementação: formulário de solicitação com resposta neutra, link de token no fragmento removido do histórico, redefinição por senha nova, limite de solicitações por e-mail/IP, persistência somente do hash e payload do outbox criptografado.

## Evidências por controle

- **CT-ID-018 — resposta neutra:** a conta ativa e o e-mail inexistente receberam HTTP 202 e a mesma mensagem exata no Chromium. PostgreSQL encontrou token e evento de outbox `RECUPERACAO_CONTA_PORTAL` apenas para a conta existente; token não apareceu em claro no banco. A conta inexistente não gerou token nem mensagem.
- **CT-ID-019 — validade e uso único:** a UI recebeu HTTP 410 para token expirado e, após um reset bem-sucedido, para a repetição do token consumido. A segunda tentativa não alterou a senha.
- **CT-ID-020 — revogação de sessão:** o token válido retornou HTTP 204, atualizou a senha e registrou `SENHA_REDEFINIDA`; a sessão anterior passou a HTTP 401 e o novo login com a senha redefinida funcionou.
- **CT-ID-021 — finalidade:** um token persistido com finalidade `ALTERACAO_EMAIL`, submetido ao endpoint de redefinição, recebeu HTTP 410 e não alterou o hash da senha.

## Reteste e ambiente

- Playwright Chromium contra Next e Spring Boot reais, PostgreSQL 16.16/Testcontainers e Flyway V390. `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout`: 1/1 passou, 0 falhas/erros; teste 60,932 s, Maven aproximadamente 64 s. Um caso direto adicional confirmou o endpoint de redefinição em conta sintética isolada.
- `PortalCliente/npm run typecheck`, `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs` e `git diff --check` passaram.
- Capturas: `evidencias/ui/portal-recuperacao-resposta-neutra.png`, `portal-recuperacao-expirada.png`, `portal-senha-redefinida.png` e `portal-recuperacao-reutilizada.png`.
- Só houve gravação no PostgreSQL efêmero. Nenhum SMTP foi chamado: o evento existente foi guardado no outbox cifrado, e o despacho de notificações permanece no escopo independente CT-NOT.

## Correção da UI

O primeiro reteste confirmou um defeito real: ao abrir dois links de recuperação diferentes na mesma rota, o formulário mantinha o token do fragmento anterior. A UI agora escuta `hashchange`, atualiza o token e limpa o estado anterior; o teste compara o token do request com o fragmento recebido. O reteste completo passou.

## Resultado

- **CT-ID-018, CT-ID-019, CT-ID-020 e CT-ID-021: APROVADOS individualmente.**
