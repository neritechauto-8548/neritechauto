# Evidências — Movimentação financeira

Execução concluída em 04/12/2026. A matriz de rastreabilidade detalha o critério e a evidência de cada controle.

## Ambiente

- Somente DEV: PostgreSQL 16.16 em `127.0.0.1:5434/nerisys`, API Spring Boot em `:8080` e Angular em `:4200`.
- PostgreSQL autenticado e `SELECT 1` aprovado. Flyway validou 30 migrations até V385, sem migrations pendentes.
- Playwright autenticou pelo formulário real de DEV. Nenhum teste foi executado em HML ou PRD.
- Inicialização e testes foram mantidos na mesma invocação do script oficial `scripts/dev/test.sh --codex-cloud --saas-only --skip-stripe-health --start`, pois o executor encerra processos de serviço iniciados em invocações independentes.

## Resultados automatizados

| Execução | Resultado | Duração |
| --- | --- | ---: |
| Testes backend financeiros direcionados, soma de quatro relatórios Surefire | 56 aprovados, 0 falhas, 0 erros, 0 ignorados | Ver relatórios em `backend/target/surefire-reports` |
| Classe `ReciboMovimentacaoServiceTest` após incluir verificações de tenant | 6 aprovados, 0 falhas, 0 erros | 6,9 s de Maven |
| Playwright final da tela, incluindo setup de autenticação | 5 aprovados, 0 falhas, 0 ignorados, 0 instáveis | 57,1 s de suíte |
| Inicialização e health DEV para a suíte Playwright | Backend e Angular responderam; banco/Flyway saudáveis | 89 s |
| Invocação completa do script DEV | Inclui startup, health e Playwright | 148 s |
| Jornada CRUD direcionada antes da regressão final | 2 aprovados, 0 falhas | 30,4 s |

Os relatórios Surefire correspondem a `FluxoCaixaControllerAuthorizationIntegrationTest`, `FluxoCaixaRequestValidationTest`, `FluxoCaixaServiceTest` e `ReciboMovimentacaoServiceTest`. As classes de serviço passaram 22/22 (`FluxoCaixaServiceTest`) e 6/6 (`ReciboMovimentacaoServiceTest`) após incluir bloqueios de edição e isolamento de funcionário. Os relatórios atuais somam 56 casos sem falhas.

O Playwright cobre: autenticação e proteção de rota/API; carregamento de lista e opções reais; resposta de erro e retry; pesquisa e filtros; viewports de 320, 768 e 1440 px; acessibilidade do modal, Escape e retorno do foco; validação que impede POST inválido; rejeição de transferência com mesma conta; criação, edição, saída, persistência, filtros e limpeza; diálogo de estorno; recibos da oficina, de duas vias e em branco, preview, download e limpeza.

## Persistência e limpeza

Antes da remoção, a jornada confirmou por API os IDs, tenant, referências, valores e alterações dos lançamentos. Após a execução, uma consulta ao PostgreSQL DEV encontrou:

| Tabela | Registros `QA-MF` restantes |
| --- | ---: |
| `fin_fluxo_caixa` | 0 |
| `contas_bancarias` | 0 |
| `fin_plano_contas` | 0 |
| `fin_tipos_documento` | 0 |

Os testes de autorização e persistência em duas empresas usam banco efêmero isolado de teste, e confirmam que leituras/escritas não atravessam o tenant e que as pernas de transferência e estorno permanecem pareadas.

## Recuperação de uma execução intermediária

Uma execução sem `--start` foi interrompida quando o processo Angular deixou de responder entre chamadas do executor. O trace registrou `ERR_CONNECTION_REFUSED`; os controles dessa execução não foram aprovados com base nela. A execução final iniciou serviços e Playwright no mesmo script e passou 5/5. Os testes unitários novos de recibo e serviço inicialmente apontaram, respectivamente, matcher varargs incorreto e stubs Mockito não utilizados. Os testes foram ajustados e as classes passaram 6/6 e 22/22.

Nenhum arquivo de sessão, credencial, trace, screenshot ou relatório bruto com dados de autenticação foi copiado para esta pasta.
