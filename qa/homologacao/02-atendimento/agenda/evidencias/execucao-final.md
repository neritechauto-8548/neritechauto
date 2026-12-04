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
| `export CHROME_BIN=/usr/bin/chromium && source scripts/dev/common.sh && dev_use_node22 && cd FrontEnd && dev_yarn ng test --watch=false --browsers=ChromeHeadless --include=src/app/theme/sidemenu/*.spec.ts` | 8/8 testes aprovados; rótulos e itens desabilitados validados no DOM | 17,72 s, incluindo compilação |
| `bash scripts/dev/test-backend.sh -Dtest=AgendamentoCancelamentoServiceTest` | 5/5 testes aprovados, 0 falhas, no profile `test` com PostgreSQL Testcontainers | 18,328 s; testes 3,174 s |
| `bash scripts/dev/test.sh --codex-cloud --saas-only --skip-stripe-health --start tests/02-atendimento/agenda/agenda.spec.ts` | 2/2 Playwright aprovados, 0 falhas, 0 instáveis | início DEV 85 s; suíte 24 s |

O fluxo Playwright autenticou o admin QA pelo formulário real, criou cliente e agendamento sintéticos via API no DEV, verificou leitura do calendário, projeção sem campos internos/financeiros, isolamento de empresa, ausência de chamadas auxiliares, teclado, atualização, cancelamento lógico e leitura posterior do status. Também mediu o modal em 320/768/1440 px. A resposta 503 e a lista vazia foram interceptadas no navegador apenas para verificar toast, retry, carregamento e estado vazio; essas duas condições não são apresentadas como falha real do backend.

## Menu

- Na execução original da Agenda, o JSON e os testes registraram os três itens como placeholders; este estado foi atualizado no reteste incremental abaixo.
- Reteste incremental de 04/12: Agenda ativa e sem rótulo no menu estático/fallback, visível pelos perfis com permissão; Boletos bancários e Conciliação bancária seguem `aria-disabled=true` com “Em breve”. `preview-menu.spec.ts` e `sidemenu.spec.ts` passaram juntos (8/8); o componente confirmou o clique e a navegação a `/agendamento/calendario`. O guard de rota e as permissões da API permaneceram inalterados. Evidência: [agenda-menu-2026-12-04.json](../../../menu/evidencias/agenda-menu-2026-12-04.json), 18,86 s incluindo compilação.

## Persistência e capturas

- Após o cenário, a API retornou o mesmo ID com status `CANCELADO`.
- Consulta SQL DEV após a limpeza retornou `agenda_qa_clientes=0` e `agenda_qa_agendamentos=0`.
- Capturas anexas: `agenda-320.png`, `agenda-768.png` e `agenda-1440.png`.
- `FrontEnd/test-results/.last-run.json` registra `status: passed` sem testes falhos; `results.json` registra 2 esperados, 0 inesperados e 0 flaky.

## Limites e decisão pendente

- Não executamos a regressão geral do SaaS porque a implementação ficou no fluxo da Agenda e os testes direcionados cobriram a tela, os serviços afetados, o endpoint e a persistência.
- A rota direta autenticada da Agenda foi validada na execução Playwright original; o guard e a autorização do backend não foram alterados no reteste do menu.
