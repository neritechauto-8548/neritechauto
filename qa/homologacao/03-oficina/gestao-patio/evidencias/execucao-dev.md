# Evidências — Gestão de pátio (DEV)

Data: 04/12/2026. Branch: `neritech/master`. Retomada sobre `c0f8fd66`; execução apenas no PostgreSQL e aplicações DEV.

## Ambiente e massa

- PostgreSQL 16.16 em `127.0.0.1:5434/nerisys`; `SELECT 1` passou. Health check de PostgreSQL, Flyway, Backend e Angular passou antes e depois dos testes. Flyway: 30 migrations aplicadas, V385, sem pendências.
- Tenant QA 01: 2 clientes, 2 veículos e 1 funcionário ativo; referências padrão não incluíam status de OS, serviços, atividades, diários ou situações. Tenant QA 02 foi usado somente para validar isolamento de leitura.
- Para gravar controles bloqueados pela falta de referências, foram criados status, serviços, situações, diário e atividades temporários no tenant QA 01. As operações foram feitas com autenticação real de DEV. Cada registro foi identificado por marcador e removido por ID/código exato após a leitura do estado persistido.
- Verificação final do PostgreSQL DEV: 0 atividades, registros filhos, situações, diários, status/serviços de teste ou mídias. Nenhuma credencial ou sessão foi versionada; HML e PRD não foram acessados.

## Testes direcionados

- Angular/Karma: `ng test --watch=false --browsers=ChromeHeadless --include=src/app/routes/patio/patio-workspace.spec.ts` — 12/12 aprovados; compilação final 14,1 s, execução total 18,0 s. Cobertura inclui datas `datetime-local`, payload com/sem OS, download autenticado Blob, ciclo da URL, movimento por diário/versão, deduplicação de OS legada, confirmação global e eventos do calendário.
- Playwright DEV permanente final: `bash scripts/dev/test.sh --codex-cloud --saas-only --skip-stripe-health tests/03-oficina/gestao-patio/gestao-patio.spec.ts` — 6/6 aprovados (setup de autenticação real incluído), 0 falhas/instáveis, cenário 36,8 s e comando total 37,5 s. Verificou sessão ausente (403/login), isolamento entre tenants (403), carga, filtros, quatro escalas e categorias do calendário, recuperação após 503, Axe, teclado e viewports 320/768/1440.
- Fluxo temporário autenticado de gravação: 2/2 com setup, execução do caso 11,6 s. Criou atividade sem OS, editou com versão, adicionou observação e serviço, carregou/baixou/removeu PNG autenticado, exercitou filtros positivos/negativos, coluna do Kanban, consultas de Entrada/Entrega, movimento no diário, conflito 409, diário fechado, recusa e confirmação de cancelamento. PostgreSQL mostrou estado `CANCELADA`, versão 3, seis eventos, diário fechado, serviço/observação persistidos e mídia removida. Fixtures foram limpas.
- Validação adicional de mídia/serviço: 2/2 com setup, caso 7,6 s. Associou serviço de 90 minutos ao funcionário ativo QA 01; PDF retornou 415, PNG acima de 5 MiB retornou 413, PNG válido com visibilidade `TODOS` retornou 200, download autenticado retornou 200 e remoção confirmada retornou 200. PostgreSQL confirmou o funcionário, os minutos e zero mídias após remoção; fixtures foram limpas.
- Cadastro com OS vinculada: Playwright temporário autenticado 2/2 (login real + cenário; cenário 5,6 s). A tela criou a atividade 9 e OS 72; `GET /v1/ordens-servico/72` retornou 200 com quilometragem 12345 e enum `TRES_QUARTOS`; leitura PostgreSQL confirmou `12345|3/4`. Uma tentativa direta com quilometragem `-1` foi rejeitada por HTTP 422 antes de gravar. Ao voltar ao Kanban, o cartão de atividade apareceu uma vez e não houve cartão legado duplicado. A fixture foi lida e limpa por ID exato; a exclusão da OS e do status temporário passou pelo endpoint autenticado (2/2 com setup, 10,8 s).
- Backend direcionado: JDK/Javac 21.0.13.1 encontrado em `.dev/tools`; `mvn -o -f backend/pom.xml -DskipTests compile` compilou o controller (3,2 s), `PatioAtividadeControllerTest` passou 1/1 (6,2 s) e `mvn -o -B ... -DskipTests package` gerou o JAR DEV (5,0 s). A suíte anterior de serviços Pátio 17/17 continua reutilizável porque essas classes não foram alteradas.
- As primeiras execuções do teste temporário corrigiram somente o harness (envelope `data`, labels sobrepostos e expectativa HTTP 422 em vez de 400); o cenário final passou. Nenhuma dessas falhas do harness foi tratada como reprovação do produto.
- As leituras antes/depois da limpeza estão refletidas na matriz. Os dois testes temporários foram removidos do código após a execução; seus resultados foram transcritos aqui e na matriz, sem deixar casos dependentes de fixture persistente.

## Defeitos encontrados e correções

- O cadastro sem OS enviava `quilometragemEntrada` e `nivelCombustivelEntrada` mesmo desligado, mas esses campos não existiam no DTO de criação do controller; o backend respondia HTTP 400. O frontend agora os omite sem OS. A execução autenticada comprovou cadastro e edição sem OS.
- O DTO/controller também foi atualizado para aceitar e encaminhar quilometragem e nível de combustível quando a OS vinculada é solicitada, com quilometragem não negativa. Esse caminho segue sem homologação de runtime.
- As imagens eram carregadas por `<img src>` sem bearer token e o endpoint protegido respondia 403. O componente passou a baixar com `HttpClient` (interceptors de sessão/tenant), exibir URL Blob e revogar URLs ao fechar/remover. A execução autenticada confirmou GET 200 e prévia visível.

## Recuperação e execução do backend

- O primeiro `health.sh` sem `--codex-cloud` não recebeu as variáveis DEV; a execução correta `health.sh --codex-cloud --saas-only` confirmou PostgreSQL, Flyway, API e Angular saudáveis. O primeiro reinício oficial detectou incompatibilidade na identificação do processo Angular já ativo e o preservou.
- O backend reiniciado sem limite de heap foi encerrado pelo cgroup (`oom_kill` observado). A aplicação foi iniciada em primeiro plano com `-Xms256m -Xmx2g`, usando o carregador oficial das credenciais QA, sem alterar arquivos de configuração; iniciou em cerca de 24 s, permaneceu saudável durante os testes e foi registrada no PID DEV gerenciado.
- Estado final do PostgreSQL: zero atividades/filhos das fixtures 8/9, zero OS 71/72 e zero status `Aberta QA Pátio`. Flyway manteve 30 migrations, V385, sem pendências. Nenhum segredo foi impresso ou versionado.

## Capturas e parecer

- `gestao-patio-320.png`, `gestao-patio-768.png` e `gestao-patio-1440.png` foram atualizadas após o teste permanente; mostram o calendário autenticado do tenant QA sem massa.
- Matriz: 14/14 controles aplicáveis aprovados. A conclusão é homologação técnica DEV da matriz aplicável; não representa validação em HML/PRD.
