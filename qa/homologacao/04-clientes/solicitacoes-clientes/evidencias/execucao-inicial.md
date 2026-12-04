# Evidência inicial — 04/12/2026

| Atividade | Resultado | Duração registrada |
|---|---|---:|
| Health PostgreSQL DEV e Flyway | PostgreSQL 16.16 respondeu `SELECT 1`; 30 migrations até V385, nenhuma pendente. API estava parada na checagem inicial. | 1 s |
| `AgendamentoSolicitacoesServiceTest` | 4 testes aprovados, 0 falhas, com Testcontainers PostgreSQL efêmero isolado. | 20,593 s Maven |
| Karma do alvo Solicitações + teste de rota | 7 testes aprovados, 0 falhas, Chrome Headless 154. | 15,89 s |

O primeiro início do Karma compilou o bundle, mas não iniciou pois `ChromeHeadless` não encontrou um binário. A localização sugerida pelo Playwright não continha o navegador. O teste foi executado com `/usr/bin/chromium`, já disponível no ambiente, sem instalar ou reconfigurar dependências. Uma execução intermediária encontrou a falta do diálogo de confirmação na tela e mock de confirmação incompleto; o componente agora monta o diálogo e os testes usam o serviço real. O reteste final direcionado passou.

A inicialização oficial reutilizou PostgreSQL e Flyway sem alteração, iniciou o backend em 27 s e Angular em 61 s, e concluiu health checks em 1 s (90 s no total). A tentativa com a autenticação compartilhada parou antes da spec porque esperava `NERITECH QA 01` na página de Empresa. A execução da spec isolada autenticou e obteve HTTP 200 da lista, mas a resposta não continha `nomeCliente`; isso demonstrou que `start.sh` reutilizou o JAR existente, anterior às mudanças fonte. O backend também encerrou entre chamadas do executor. O pacote backend atual ainda precisa ser gerado e retestado dentro do fluxo `test.sh --start`.

Ainda não há aprovação da query atual, persistência HTTP, leitura integrada nem multiempresa nesta evidência inicial. A operação Playwright realizou cleanup sintético no bloco `finally` após cada tentativa.

Após empacotar o backend fonte atualizado, a spec autenticou, criou massa sintética, consultou a projeção com `nomeCliente`, `empresaNome` e campos mínimos, validou a linha/detalhe e a responsividade da lista. O axe interrompeu antes da alteração de status por botão sem nome, divergência entre conteúdo visível e nome acessível, e baixo contraste em breadcrumbs, cabeçalhos e rótulos do detalhe. As correções de acessibilidade estão em reteste; a spec também valida as mudanças de status e o valor persistido após o axe.
