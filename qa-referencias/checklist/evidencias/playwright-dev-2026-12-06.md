# Evidência DEV — Checklist de veículos

Data: 2026-12-06 (UTC)

Branch: `neritech/master`

Ambiente: PostgreSQL DEV 16.16, Spring Boot DEV, Angular DEV, login real de QA e Chromium via Playwright.

## Execuções

- Regressão focada final: `bash scripts/dev/test.sh --codex-cloud --saas-only --skip-stripe-health --start tests/03-oficina/inspecoes-checklists/` — 6/6 aprovados, 0 falhos, 0 ignorados, 0 instáveis. São cinco cenários da tela mais o setup de autenticação real. Playwright: 32,4 s; comando completo: 119 s.
- Fluxo novo direcionado: `bash scripts/dev/test.sh --codex-cloud --saas-only --skip-stripe-health --start --grep 'adiciona e remove item extra'` — 2/2 aprovados, contando autenticação e o caso alvo; cenário alvo: 5,8 s.
- No primeiro ciclo do fluxo novo, uma asserção apontou para o primeiro `span` (rótulo “Observação”) em vez do contador de anexo. A execução já havia provado upload e recuperação de bytes. O seletor foi corrigido, a contagem passou a exibir singular correto e o cenário direcionado e a regressão final passaram.
- Teste unitário de compatibilidade de categorias: 3/3 aprovados em execução anterior; arquivo não foi alterado após essa evidência.
- Empacotamento Maven do backend foi aprovado após a correção de SQL qualificado (`it.versao`) e antes da regressão Playwright final.

## Ambiente e persistência

- PostgreSQL respondeu `SELECT 1`; versão 16.16, banco `nerisys`, 31 migrations Flyway aplicadas, versão mais recente 386 e nenhuma migration pendente.
- O fluxo real usou conta QA DEV e criou/atualizou somente registros sintéticos. Credenciais, token de sessão, screenshots com dados do tenant e arquivos de autenticação não foram adicionados à evidência versionada.
- Agregados de persistência: 2 inspeções CHECK_IN concluídas sem OS; 1 inspeção OS concluída com vínculo; dados de entrada da OS confirmados como quilometragem 123456 e combustível `1/2`; token nulo nas 3 inspeções concluídas do fixture; 1 evidência persistida para o fixture de upload.
- O arquivo PNG foi recuperado pelo endpoint autenticado e os bytes retornados coincidiram com os bytes enviados. Upload `text/plain` recebeu HTTP 400; PNG permitido recebeu HTTP 201; remoção de item extra recebeu HTTP 204.
- O filtro HATCH respondeu HTTP 200 e não retornou resultados. Os veículos disponíveis no fixture QA estavam com categoria nula; por isso o resultado positivo do filtro permanece bloqueado, não aprovado.

## Tempos observados

- Na última rodada fria: PostgreSQL e Flyway ~1 s; inicialização/health do backend 29 s; Angular 55 s; suite Playwright 34 s; comando total 119 s.
- O script oficial encerra os serviços de aplicação ao sair. As próximas execuções devem continuar usando health check e inicialização condicional do `scripts/dev/test.sh`.

Relatório Playwright detalhado gerado localmente em `FrontEnd/test-results/results.json` (ignorado pelo Git); a evidência rastreável e segura está resumida neste arquivo.
