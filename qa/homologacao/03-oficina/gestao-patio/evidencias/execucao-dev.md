# Evidências — Gestão de pátio (DEV)

Data: 04/12/2026. Branch: `neritech/master`, base `516c8d67`. Área coberta: rota `/patio` e dependências diretas. Execuções feitas apenas em DEV.

## Ambiente e dados

- PostgreSQL 16.16 em `127.0.0.1:5434/nerisys`; `SELECT 1` respondeu. Health check `bash scripts/dev/health.sh --codex-cloud --saas-only` passou.
- Flyway: 30 migrations aplicadas, versão `V385`, sem pendências. Backend Spring Boot e Angular responderam ao health check após inicialização oficial DEV.
- Inventário autenticado no tenant QA 01: 2 clientes, 2 veículos, 1 funcionário, 0 status elegíveis de OS, 0 serviços, 0 atividades de Pátio, 0 diários e 0 situações. Tenant QA 02 não tinha clientes/veículos/status/serviços/atividades/diários/situações; tinha 1 funcionário.
- Playwright de leitura não criou registros de Pátio. Testes de gravação que exigem status/atividade/situação/diário permanecem bloqueados; a tela de situação não expõe remoção, então nenhum dado permanente de teste foi inserido. Credenciais e sessões não foram versionadas.

## Testes direcionados

- Angular/Karma: `ng test --watch=false --browsers=ChromeHeadless --include=src/app/routes/patio/patio-workspace.spec.ts` — 6/6 aprovados (aprox. 21,3 s; compilação aprox. 17,5 s).
- Playwright DEV: autenticação real de admin mais 3 testes Pátio — 4/4 aprovados, 0 falhas, 0 instáveis, duração 22,17 s. Incluiu redirecionamento sem sessão e API 403, isolamento entre tenants (403), leituras autenticadas, estado vazio da busca, navegação de datas, axe sem violações e viewport 320/768/1440 sem overflow. `FrontEnd/test-results/results.json` é artefato local ignorado pelo Git; as capturas necessárias estão preservadas nesta pasta.
- Backend Maven/Surefire direcionado: 17/17 aprovados, 0 falhas (PatioAdjustmentServiceTest: 3; PatioTimerServiceTest: 5; PatioServiceTest: 7; PatioAlertServiceTest: 2; execução reportada em aproximadamente 19,5 s). Esses testes cobrem serviços legados relacionados a OS/pátio; não existe teste de serviço `PatioAtividadeService` na suíte executada.
- Uma tentativa posterior de recompilar testes backend parou antes da compilação: o host expõe Java 21 runtime, mas não contém `javac`, necessário ao `maven-compiler-plugin` configurado para release 21. Não foi instalado nem reconfigurado software; nenhum teste adicional de backend é declarado.
- `git diff --check` passou antes do fechamento desta evidência; a verificação final será repetida antes do commit. Não foi executada regressão global, pois as mudanças estão restritas ao workspace Pátio e foram cobertas por testes direcionados.

## Capturas

- `gestao-patio-320.png`, `gestao-patio-768.png`, `gestao-patio-1440.png`: calendário autenticado depois do retorno para Hoje; estado vazio real do tenant QA.

## Resultado

A matriz independente contém 14 controles: 2 APROVADOS, 4 PENDENTES e 8 BLOQUEADOS. Não é homologação integral. Pendências são detalhadas em `../matriz-patio.csv`; os bloqueios dependem de massa de referência DEV gerenciável e removível (status de OS, atividade, serviços, situações e diário).
