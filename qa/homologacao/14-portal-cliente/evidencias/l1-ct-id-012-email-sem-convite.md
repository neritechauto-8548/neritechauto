# CT-ID-012 — e-mail coincidente sem convite

- Data: 2026-12-07 UTC; branch `neritech/master`.
- Critério: possuir o mesmo e-mail no cadastro interno e em uma conta Portal não cria vínculo sem convite emitido e aceito.

## Execução

- A integração criou cliente interno e conta Portal ativa com o mesmo e-mail, sem convite nem vínculo prévio.
- Chromium autenticou a conta pelo BFF real. A rota de oficinas respondeu HTTP 200 com lista vazia; a interface informou que a conta não possui oficina com acesso ativo.
- Após o fluxo, a consulta PostgreSQL verificou zero linhas em `vinculos_portal` para a empresa, cliente e destinatário. O mesmo E2E preservou o cenário de conta compartilhada entre aplicações e a jornada de convite existente.
- Teste: `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` — 1/1 passou, 0 falhas/erros; tempo do teste 56,431 s. PostgreSQL 16.16 efêmero via Testcontainers; Flyway V390. DEV persistente, HML e PRD não foram usados.
- Verificações direcionadas: `PortalCliente/npm run typecheck`, `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs` e `git diff --check` passaram.
- Evidência visual: `evidencias/ui/portal-sem-convite-real.png`.

## Correção durante o reteste

A primeira execução do cenário novo expôs uma corrida na ação “Sair e tentar com outra conta”: o formulário podia ser preenchido enquanto o logout aguardava, e o handler limpava os campos depois, impedindo a nova tentativa de login. A segunda execução, com diagnóstico da requisição ausente, confirmou a mesma causa. O formulário agora limpa os campos antes de aguardar logout, desabilita os campos durante o envio e trata resposta de logout não bem-sucedida; o teste aguarda o formulário ficar vazio e habilitado. O reteste seguinte passou e observou as requisições BFF esperadas.

## Resultado

- **Status: APROVADO.** A coincidência de e-mail, sem convite, não concede acesso ao cliente nem cria vínculo persistido.
