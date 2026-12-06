# Execução DEV — Diagnósticos

Data: 2026-12-06 UTC. Branch `neritech/master`; ambiente Codex Cloud DEV. Nenhum acesso a HML/PRD.

## Ambiente validado

- PostgreSQL local DEV em `127.0.0.1:5434/nerisys`, servidor 16.16; autenticação e `SELECT 1` passaram.
- Flyway: 31 migrations, versão 386, zero falhas e zero pendências.
- Backend Spring Boot e Angular SaaS responderam aos health checks durante a rodada final; login feito pelo formulário real.
- Nenhuma reinstalação, alteração de profile ou recriação de banco. O JAR existente foi empacotado após mudança de backend.

## Comandos e resultados

1. `bash scripts/dev/test-backend.sh -Dtest=AuditorAwareImplTest,JwtAuthenticationFilterTest,JwtAuthenticationFilterTrialTest` — **11/11 aprovados**, 6,677 s.
2. Maven offline com Java 21: `-DskipTests package` — **BUILD SUCCESS**, 5,415 s.
3. `bash scripts/dev/test.sh --codex-cloud --saas-only --skip-stripe-health --start tests/03-oficina/diagnosticos` — **3/3 aprovados**, zero falhas/ignorados/instáveis; dois cenários de produto (`crud.spec.ts`, `smoke.spec.ts`) mais setup de login; suíte 39 s e wrapper 125 s. Startup e health dos serviços: 84 s; backend 28 s e Angular 55 s.

O CRUD autenticado verificou criação/edição/exclusão, PostgreSQL, autoria real do JWT, filtros, teclas, peças e situações, recusa API de relato acima de 2.000 caracteres (422), recusa de peça indisponível/situação inválida (400), normalização do nome de peça, PDF, usuário sem permissão e isolamento entre empresas. A consulta PostgreSQL confirmou tenant, veículo, relato, peça, autor de criação/atualização e timestamps.

O smoke verificou acesso anônimo, listagem autenticada, 503 sintético seguido de recuperação real, Axe na lista/drawer, lista em 320/768/1440 px e drawer em 320 px sem overflow. A varredura da tela de detalhe também passou Axe no CRUD.

O PDF gerado para fixture sintética foi conferido via `pdftotext`: ID do diagnóstico, nome sintético do cliente, placa/chassi, peça, situação `SUBSTITUIR` e relato atualizado. Cópia sanitizada em `diagnostico-pdf-dev.pdf`.

## Limpeza e falhas anteriores

Após a rodada final, PostgreSQL retornou zero para os marcadores sintéticos nas tabelas de diagnósticos, clientes, veículos e produtos. Não foram removidos registros fora desses marcadores.

Uma execução antes da atualização do JAR não é evidência de aprovação: gravou uma fixture de teste com relato acima do limite. O registro, veículo e cliente exatos foram removidos em transação e a ausência foi confirmada. A execução seguinte confirmou 422; o teste passou a esperar o status contratado. Uma tentativa posterior falhou no setup por PID zumbi e `ECONNREFUSED`, sem executar cenários; os serviços foram restabelecidos com os scripts oficiais e o comando final acima passou.

Foi tentada também a suíte backend ampla (`bash scripts/dev/test-backend.sh`): 607 testes, 13 falhas, 12 erros e 2 ignorados em 4m05s; os relatórios JUnit permanecem em `backend/target/surefire-reports/`. Duas falhas do teste de trial foram resolvidas por compatibilidade no filtro e o conjunto focado passou 11/11; as demais são falhas de OS, Entrega de Materiais, Relatórios Jasper e incompatibilidade entre `RecursosReferenciaControllerTest` e seu construtor. Não foram repetidas nem corrigidas aqui porque não são comportamentos desta tela. A suíte ampla continua não verde.
