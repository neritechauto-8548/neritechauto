# L14 — CT-UI-007, zoom nativo de 200% no login local

Data: 08/12/2026

- Rota local `/login`, perfil DEV, HTTP 200. Foi usado Chromium isolado e descartável; o zoom nativo do Chrome foi aplicado pela interface do navegador até o indicador mostrar 200%.
- Janela do navegador: 1349 × 758 px. Em 200%, o layout adaptou para uma coluna e ocultou o painel de imagem. O título e a introdução ficaram legíveis; o formulário continua verticalmente abaixo da dobra.
- Métricas do DOM no estado de 200%: `innerWidth=720`, `clientWidth=712`, `documentElement.scrollWidth=712`, `body.scrollWidth=713`, `devicePixelRatio=2`; `scrollWidth` não excedeu `clientWidth` e não houve overflow horizontal.
- Captura com o indicador nativo de 200% visível: `evidencias/ui/portal-local-dev-login-zoom-200.jpg`.
- A janela isolada foi encerrada após a captura. Nenhum login, sessão, seed ou dado empresarial foi gravado.
- Esta prova cobre apenas o login. Zoom nas sete telas autenticadas, tema escuro, contraste completo, leitor de tela, cores forçadas e estados auxiliares ainda não foram validados. `CT-UI-007` permanece PENDENTE.
