# Evidências finais — Agenda — 04/12/2026

Ambiente exclusivamente DEV. Nenhuma credencial, token, cookie ou sessão foi incluída neste relatório.

## Ambiente

- PostgreSQL 16.16: `127.0.0.1:5434/nerisys`; `SELECT 1` e autenticação confirmados.
- Flyway: 30 migrations aplicadas até V385; sem migration pendente.
- Spring Boot e Angular SaaS responderam aos health checks em `/api` e na porta 4200. Inicialização final: 85 s (backend 26 s e Angular 57 s); o script reutilizou PostgreSQL e não recriou banco.

## Testes direcionados

| Comando/atividade | Resultado | Duração observada |
|---|---:|---:|
| `export CHROME_BIN=/usr/bin/chromium && source scripts/dev/common.sh && dev_use_node22 && cd FrontEnd && dev_yarn ng test --watch=false --browsers=ChromeHeadless --include=src/app/routes/agendamento/calendario-agendamento/calendario-agendamento.spec.ts` | 7/7 testes aprovados | 25,56 s, incluindo compilação |
| `bash scripts/dev/test-backend.sh -Dtest=AgendamentoCancelamentoServiceTest` | 5/5 testes aprovados, 0 falhas, no profile `test` com PostgreSQL Testcontainers | 18,328 s; testes 3,174 s |
| `bash scripts/dev/test.sh --codex-cloud --saas-only --skip-stripe-health --start tests/02-atendimento/agenda/agenda.spec.ts` | 2/2 Playwright aprovados, 0 falhas, 0 instáveis | início DEV 85 s; suíte 24 s |

O fluxo Playwright autenticou o admin QA pelo formulário real, criou cliente e agendamento sintéticos via API no DEV, verificou leitura do calendário, projeção sem campos internos/financeiros, isolamento de empresa, ausência de chamadas auxiliares, teclado, atualização, cancelamento lógico e leitura posterior do status. Também mediu o modal em 320/768/1440 px. A resposta 503 e a lista vazia foram interceptadas no navegador apenas para verificar toast, retry, carregamento e estado vazio; essas duas condições não são apresentadas como falha real do backend.

## Persistência e capturas

- Após o cenário, a API retornou o mesmo ID com status `CANCELADO`.
- Consulta SQL DEV após a limpeza retornou `agenda_qa_clientes=0` e `agenda_qa_agendamentos=0`.
- Capturas anexas: `agenda-320.png`, `agenda-768.png` e `agenda-1440.png`.
- `FrontEnd/test-results/.last-run.json` registra `status: passed` sem testes falhos; `results.json` registra 2 esperados, 0 inesperados e 0 flaky.

## Limites e decisão pendente

- Não executamos a regressão geral do SaaS porque a implementação ficou no fluxo da Agenda e os testes direcionados cobriram a tela, os serviços afetados, o endpoint e a persistência.
- `AG-01` segue `BLOQUEADO`: o menu mantém “Agendamentos” desabilitado e rotulado “Em breve” no menu configurado e no fallback. A rota direta autenticada foi testada. Este relatório não altera a decisão de produto nem declara 100% de homologação.
