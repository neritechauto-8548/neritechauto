# Homologação — Inventários

## Identificação e retomada

- Alvo: Inventários do estoque.
- Rotas: `/configuracoes/inventario` e `/configuracoes/inventario/:id/itens`.
- Branch: `neritech/master`.
- Baseline: `d365b84c`.
- Início: 2026-12-03.
- Ambiente: DEV Codex Cloud, PostgreSQL 16 em `nerisys`, Flyway V385.
- Não havia checkpoint, matriz nem teste dedicado do alvo neste checkout; esta é a trilha inicial, sem reaproveitar como aprovação evidências de telas vizinhas.
- Preservadas alterações locais preexistentes fora do escopo (Backoffice, PortalCliente, Landing Page e artefatos fiscais de Compras); não serão incluídas nos commits desta homologação.

## Escopo e dependências

Inclui listagem, filtro, paginação, cabeçalho do inventário, itens contados, status exibidos, quantidades e valores, validação, persistência, permissões, isolamento por empresa, feedback, acessibilidade e responsividade nas duas rotas. Dependências diretas: Produtos, Estoque e Localizações, apenas para resolver referências e o saldo registrado no momento da contagem. APIs: `/v1/inventarios` e `/v1/itens-inventario`; tabelas: `inventarios`, `itens_inventario`, com referências diretas a `produtos`, `estoques` e `localizacoes_estoque`.

Fora do escopo: compras/recebimentos, vendas, ordens de serviço, contagem física fora das rotas do alvo, relatórios gerais, integrações externas e alteração de estoque por fluxo alheio ao Inventário. A semântica de `AJUSTADO` e o momento/efeito de lançar ajuste no saldo ainda precisam ser confirmados pelo comportamento vigente ou especificação do produto; não se executará mudança de saldo baseada em suposição.

## Aplicabilidade do catálogo de 42 seções

As seções aplicáveis e as não aplicáveis, com justificativa individual, estão em `evidencias/aplicabilidade-42-secoes.csv`. O catálogo orienta critérios da tela; não dispara 42 suítes nem homologação de módulos independentes.

## Verificação do ambiente

- `bash scripts/dev/health.sh --codex-cloud --saas-only`: aprovado em 2026-12-03. PostgreSQL `SELECT 1`; 30 migrations aplicadas até V385 sem pendências; API e Angular responderam. A duração exibida pelo health foi 0 s por atividade e 0 s total (resolução inteira do script).
- Evidência sanitizada: `evidencias/ambiente-dev.json`.
- Login real, autorização, Playwright e dados de Inventários ainda não foram exercitados nesta etapa.

## Engenharia reversa inicial

- Frontend: `FrontEnd/src/app/routes/configuracoes/inventario/`, com listagem `inventario.ts/html`, diálogos de cabeçalho e item, serviços HTTP e página de itens. Rotas registradas em `configuracoes.routes.ts`.
- Backend: controllers, services, DTOs, mappers, repositories e entidades em `backend/src/main/java/com/neritech/saas/estoque/`; ainda não foram localizados testes de Inventário.
- Schema base em V1: unicidade de código por empresa; FKs de item para inventário/produto/localização; sem `empresa_id` em `itens_inventario`.
- Riscos observados em leitura estática, ainda sem status de falha executada: a UI inicializa quantidade de sistema em zero e envia quantidade/status/usuário como campos editáveis pelo cliente; serviço não consulta estoque nem valida a pertença dos registros relacionados; os controllers não declaram permissões; entidade de item não é tenant-scoped; totais do cabeçalho são ignorados no mapper; exclusão de inventário é física com cascata; erros de gravação dos diálogos não têm feedback; lista busca no máximo 1000 e pagina apenas no cliente.
- Próxima etapa: criar reprodução direcionada com autenticação real/DEV, identificar contratos de permissões já provisionados e confirmar como `estoques` representa saldo antes de alterar lógica de negócio.

## Matriz e execução

- Matriz: `matriz-inventarios.csv` (16 controles independentes; todos inicialmente `PENDENTE`, sem evidência executada).
- Regressão ampla não executada nesta etapa.
- Não há conclusão de homologação neste checkpoint.

## Checkpoint atual

Etapa 1 — Analisar: delimitada inicialmente, ambiente verificado e controles registrados. A engenharia reversa continuará para resolver semântica de saldo, estados e permissões.

Etapas 2–5 — Implementar e corrigir, testar e retestar, validar e homologar: pendentes. Nenhuma alteração funcional foi feita.

Parecer atual: **NÃO HOMOLOGADO — análise em andamento**. Nenhum controle está aprovado. Retomar por INV-01 e INV-03 a INV-09 após concluir a investigação de contratos e executar reprodução integrada. SHA baseline: `d365b84c`.
