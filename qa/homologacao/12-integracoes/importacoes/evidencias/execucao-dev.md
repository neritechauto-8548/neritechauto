# Execução DEV — Importações

## Ambiente e integridade

- Branch `neritech/master`; base do marco `d5b5f27d`.
- `bash scripts/dev/health.sh --codex-cloud --saas-only`: PostgreSQL DEV 16.16 em `127.0.0.1:5434/nerisys`, `SELECT 1`, 30 migrations Flyway até V385; backend e Angular responderam. A execução levou menos de um segundo.
- Nenhum dado de negócio foi gravado, nenhuma migration foi criada e nenhum ambiente HML/PRD foi utilizado.
- O setup automatizado de login não foi chamado porque esta sessão não tinha as variáveis de senha de QA. O Playwright reutilizou o storage state DEV já presente (não versionado); a tela autenticada abriu e o teste sem sessão redirecionou a `/auth/login`. O conteúdo do arquivo de sessão não foi inspecionado ou alterado, e ele não será incluído no commit.

## Testes unitários

- Comando: `CHROME_BIN=/usr/bin/chromium ./node_modules/.bin/ng test --watch=false --browsers=ChromeHeadless --include=src/app/routes/importacoes/importacoes-csv.spec.ts`.
- Resultado: **7/7 aprovados**. Cobertura: BOM, delimitador, aspas escapadas, multiline, CSV malformado, interrupção antecipada, cabeçalhos, arquivo vazio/limite, proteção contra fórmulas, campos obrigatórios, datas, documento e valores enumerados.

## Playwright direcionado

- Comando: `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium node playwright/qa.mjs run dev tests/12-integracoes/importacoes/importacoes-centro.spec.ts --no-deps`.
- Resultado: **5/5 aprovados em 21,8 s**.
- Cobriu: sessão obrigatória; busca e seleção dos nove modelos; downloads de modelo; largura de 320/768/1440 px; Axe A/AA e WCAG 2.1 A/AA sem violações no centro; CSV válido de cada tipo; extensão inválida; cabeçalho/colunas/campos inválidos; exportação de erros com neutralização de fórmulas; limite de 5.000 linhas do NCM.
- A verificação de persistência no PostgreSQL não se aplica ao marco: nenhuma rota de gravação foi chamada. Controles de persistência e isolamento permanecem pendentes.

## Build

- Comando: `NG_BUILD_MAX_WORKERS=1 ./node_modules/.bin/ng build --configuration development`.
- Resultado: bundle Angular concluído em **47,8 s**. A primeira execução sem limite de workers encerrou com código 137; limitar o paralelismo permitiu concluir sem reiniciar serviços.
- Permanecem avisos Sass `@import` nos relatórios de clientes e veículos, módulos fora deste escopo; não houve erro de compilação.

## Tentativas e correções registradas

- Uma execução E2E foi bloqueada pelo overlay TS7030 (callback sem retorno em todos os caminhos); a implementação foi corrigida e o build/testes subsequentes passaram.
- Uma asserção E2E esperava texto ambíguo e foi restringida ao heading correto; a segunda execução passou.
- O teste do limite gerou milhares de erros de largura e expôs excesso de renderização; a amostra visual foi limitada a 200 linhas, preservando até 5.000 registros no relatório. O reteste específico e a suíte completa passaram.
- Nenhuma tentativa repetiu causas já resolvidas; os testes aprovados anteriormente de busca/modelos/responsividade foram reutilizados até o marco de regressão final, quando a suíte da tela foi executada novamente.
