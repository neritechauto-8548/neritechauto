# L16 — CT-UI-006, foco nas rotas públicas de autenticação, 08/12/2026

- **Ambiente:** Portal local DEV em `127.0.0.1:3001`; Playwright Chromium, viewport 390 × 844 px. As rotas `/login` e `/recuperar-senha` retornaram HTTP 200.
- **Login:** Tab percorreu 7 controles visíveis na ordem do DOM: marca/início, e-mail, senha, revelar senha, entrar, recuperar senha e consultar OS. Cada controle recebeu `:focus-visible`.
- **Recuperação:** Tab percorreu 4 controles: marca/início, e-mail, enviar instruções e voltar para entrar. Cada controle recebeu `:focus-visible`.
- **Layout:** sem overflow horizontal em ambas as rotas. As capturas mostram o foco visível no campo de e-mail e foram revistas visualmente.
- **Segurança do exercício:** não foram preenchidas credenciais, enviados formulários, criadas sessões ou alterados dados. Não houve chamada de criação de recuperação; nenhum banco ou Docker foi usado.
- **Capturas:** `ui/portal-local-dev-login-focus-email-390.png` e `ui/portal-local-dev-recovery-focus-email-390.png`.
- **Status:** CT-UI-006 permanece PENDENTE. Esta prova cobre login/recuperação a 390 px; ainda faltam outros estados auxiliares, overlays aplicáveis e confirmação ampla de foco nas superfícies autenticadas.
