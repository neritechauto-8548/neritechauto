# Evidências — Entregas e devoluções

Data da execução: 03/12/2026. Branch: `neritech/master`.

## Ambiente

- Testes visuais e autenticação executados apenas no DEV interno: PostgreSQL 16.16 em `127.0.0.1:5434/nerisys`, schema `public`, Flyway V385 (30 migrations). `SELECT 1`, readiness da API e rota de login Angular responderam com sucesso.
- A autenticação Playwright usou o formulário real e o administrador sintético de QA DEV. Nenhuma credencial ou estado de sessão foi versionado.
- Os testes de integração Spring usaram PostgreSQL isolado pelo Testcontainers. Não criaram operações válidas de entrega/devolução no DEV.
- Três cenários de interface usam respostas sintéticas identificadas no teste (devolução por tipo, catálogo do drawer e modal/download PDF); autenticam a sessão no DEV real e não gravam dados de movimentação.
- `start.sh` reutilizou o backend após validação de readiness. O Angular existente serviu a rota e health checks com HTTP 200; o script de startup recusou adotá-lo porque o argumento de processo é `ng serve` e não contém o marcador interno `@angular/cli/bin/ng.js`. O processo foi preservado, sua configuração DEV e resposta foram verificadas, e a suíte prosseguiu sem reconfigurá-lo.

## Resultados

| Verificação | Resultado | Tempo observado |
|---|---:|---:|
| Integração backend `EntregaMateriaisTenantIntegrationTest` | 6/6 aprovados; após incluir busca parcial, PDF de devolução e isolamento, cenário principal retestado 1/1 | suíte 49,97 s; retestes direcionados 41,83 s e 43,49 s (incluem boot Spring/Testcontainers) |
| Playwright final da tela, com login real | 7/7 aprovados, 0 falhas, 0 ignorados, 0 instáveis | 37,34 s |
| Build de produção Angular | sucesso | 66,92 s |
| Empacotamento Spring `-DskipTests package` | sucesso | 4,93 s |
| Health DEV e Flyway | PostgreSQL, backend e Angular saudáveis; sem migrations pendentes | aproximadamente 1 s |

Comandos de referência:

- `bash scripts/dev/test-backend.sh -Dtest=EntregaMateriaisTenantIntegrationTest`
- `bash scripts/dev/test-backend.sh '-Dtest=EntregaMateriaisTenantIntegrationTest#entregaDevolveParcialmenteGeraPdfEIsolaEmpresa'`
- `bash scripts/dev/test.sh --codex-cloud --saas-only --skip-stripe-health tests/06-estoque-compras/entregas-devolucoes/entregas-devolucoes.spec.ts`
- `source scripts/dev/common.sh && dev_init_runtime && dev_use_java21 && "$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn" -o -B -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" -f "$DEV_ROOT/backend/pom.xml" -DskipTests package`
- `source scripts/dev/common.sh && dev_use_node22 && cd FrontEnd && dev_yarn build`
- `bash scripts/dev/health.sh --codex-cloud --saas-only`

## Capturas

`lista-320.png` e `lista-1440.png` mostram a listagem vazia sob sessão real QA DEV, sem dados de operação. `drawer-catalogo-320.png` e `drawer-catalogo-1440.png` mostram a seleção de materiais com fixture sintética e sessão QA DEV. A captura móvel comprova que o botão primário está dentro do viewport; a tabela mantém rolagem horizontal própria.

## Avisos do build

O build não falhou. Imprimiu alerta de dados `baseline-browser-mapping` desatualizados, avisos Sass `@import` em relatórios de clientes/veículos fora do escopo e limites de estilo já excedidos em perfil e telas de clientes. Não são regressões introduzidas nesta tela.
