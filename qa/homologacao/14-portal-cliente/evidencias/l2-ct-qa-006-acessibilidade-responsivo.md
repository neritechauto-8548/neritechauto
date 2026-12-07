# Evidência L2 — CT-QA-006: teclado e reflow responsivo

- **Data:** 07/12/2026 UTC.
- **Branch/base:** `neritech/master`, checkout `13841516` antes das alterações deste controle.
- **Critério verificável:** no formulário de login, Tab percorre e-mail → senha → mostrar senha → enviar, com foco visível na senha e no botão de envio. Com sessão real do Portal, `/veiculos` e `/orcamentos` carregam a tela sem rolagem horizontal em viewports CSS de 390 px e 640 px. 640 px representa a largura CSS equivalente a 200% num viewport desktop de 1280 px; não é uma medição do zoom dos controles do navegador.
- **Execução:** `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1 teste, 0 falhas, 0 erros, 0 ignorados. Chromium/Playwright autenticou pelo BFF real e conferiu a ordem de foco, `:focus-visible`, cabeçalhos, conteúdo carregado e `documentElement/body.scrollWidth <= innerWidth + 1` nas duas rotas e larguras. PostgreSQL 16.16/Testcontainers, 35 migrations Flyway até V390; método 91,07 s e Maven 1m35s.
- **Reteste de evidência:** a primeira passagem funcional aprovou, mas a captura em 640 px ocorreu antes do carregamento assíncrono da lista. O smoke foi ajustado para aguardar veículo e cartão de orçamento e então repetido; a execução final passou e ambas as capturas mostram dados carregados.
- **Evidências visuais:** `evidencias/ui/portal-qa-006-mobile-390.png` e `evidencias/ui/portal-qa-006-zoom-200-640.png`.
- **Seções aplicáveis:** 01–07 (escopo e rastreabilidade); 27–32 (interface, formulário, feedback, responsividade e acessibilidade); 36–42 (Playwright, testes, fixture real, reteste, evidência, checkpoint e Git).
- **Não aplicáveis neste controle:** 08–26 (regras de negócio e integrações de domínio, autorização de dados e persistência não são o critério de teclado/reflow); 33–35 (métricas de performance, integrações externas e relatórios não são exercitados por este controle).
- **Limite da conclusão:** aprovação cobre sequência de teclado/foco e reflow das duas rotas nas larguras descritas; não equivale a auditoria WCAG completa, teste de leitor de tela, contraste ou zoom real do navegador.
- **Status:** CT-QA-006 `APROVADO` dentro do critério acima.
- **Próximo controle independente pendente:** CT-ID-025 — invalidação do canal anterior após alteração de credenciais.
