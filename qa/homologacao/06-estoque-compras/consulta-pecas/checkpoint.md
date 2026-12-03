# Homologação — Consulta de peças

## Identificação e retomada

- Tela: Consulta de peças — SaaS Backoffice.
- Rotas: `/produtos-servicos/consulta-pecas` e `/produtos-servicos/consulta-pecas/:id`.
- Branch: `neritech/master`.
- SHA base: `29f30163e98a8a554881742076e420d97f5aa1a1` (`feat(kits): complete Kits screen homologation`).
- Ambiente: DEV Codex Cloud, PostgreSQL 16 em `127.0.0.1:5434/nerisys`, Flyway V385.
- Estado Git ao retomar: somente alterações locais preexistentes em `Backoffice/next-env.d.ts`, `PortalCliente/next-env.d.ts`, `landpage/next-env.d.ts` e arquivo de build `Backoffice/tsconfig.tsbuildinfo`; preservados e fora do escopo.
- Checkpoint específico da tela e testes: não existiam. `FrontEnd/tests/06-estoque-compras/consulta-pecas/` continha apenas `.gitkeep`.
- A homologação anterior de Produtos cobre `/produtos-servicos/estoque` e `/produtos-servicos/produto/:id`, não esta rota própria de consulta. Seus resultados de API/estoque/movimentações só serão reutilizados quando o endpoint e a condição de aceite forem idênticos.

## Escopo

Validar a consulta autenticada de peças por busca, filtros, status, ordenação e paginação; navegação ao detalhe consultivo; leitura do estoque, aplicações, peças substitutas e últimas compras; estados de erro/carregamento/vazio; controles visíveis (filtros, colunas, expandir e selecionar); segurança multiempresa; acessibilidade e responsividade.

Não inclui cadastro/edição/exclusão de produtos, lançamento de compras, movimentação de estoque, consumo em OS/vendas, relatórios/exportação, integração externa nem re-homologação da tela de Produtos. Esses domínios serão acessados apenas por APIs de leitura diretamente usadas por esta tela.

## Aplicabilidade das 42 seções

Registrada individualmente em `evidencias/aplicabilidade-42-secoes.csv`. Seções não aplicáveis: 02 (perfil profissional não é comportamento do produto); 11 (a tela é somente consulta); 16 (jornadas operacionais de OS/venda não são parte da consulta); 18 (a rota não executa escrita transacional); 33 (não há SLO ou perfil de volume aprovado, sem inventar uma meta); 34 (não há integração externa); 35 (a tela não oferece impressão ou exportação). A abrangência de busca, API, autenticação, persistência lida, UX, acessibilidade e dependências diretas está nas seções aplicáveis.

## Ambiente DEV

- Primeira checagem: PostgreSQL/SELECT 1 e Flyway aprovados; API e Angular estavam parados, sem listener em 8080/4200.
- `bash scripts/dev/start.sh --codex-cloud --saas-only`: reutilizou o PostgreSQL existente; nenhuma migration pendente; iniciou backend em 26 s e Angular em 59 s; health final API/Angular aprovado; duração total 87 s.
- Nenhuma massa de produto foi criada manualmente até este checkpoint. A inicialização usou o bootstrap QA idempotente vigente.

## Análise inicial

Achados de código que precisam de correção ou teste direcionado:

1. A consulta envia `size=500` e não apresenta paginação.
2. A pesquisa superior envia texto como `descricao` em vez de busca geral `search`.
3. `Mostrar peças substitutas` inicia marcado, restringindo o catálogo por padrão.
4. O filtro de estoque envia `estoqueDisponivel`, mas a API espera `comEstoque`.
5. Ordenação usa `descricao`; a API do produto ordena pela propriedade `nome`.
6. Falha de listagem aparece como estado vazio; detalhes falhos redirecionam sem explicar o erro.
7. O seletor “Filtrar por” e os botões “Colunas” e expandir não têm interação implementada; o contador de filtros fica fixo em zero.
8. Navegação listagem→detalhe→voltar usa o mesmo componente e lê `snapshot` somente em `ngOnInit`; a rota não reage a mudanças de parâmetros.
9. O ícone de últimas compras abre o detalhe sem selecionar a aba; abas de aplicações/substitutas/compras exibem vazios fixos e a linha de estoque usa nome de empresa codificado.
10. O painel de filtros usa `position: fixed` local, sem overlay global/foco modal do padrão do repositório.

Dependências diretas confirmadas: `ProdutoService` → `GET /v1/produtos` e `GET /v1/produtos/{id}`; `DetalheProdutoService` → estoque por empresa/produto e movimentações por empresa/produto; persistência `produtos`, `estoques` e movimentações. Backend e banco são contratos já usados por Produtos; não há indicação de migration necessária.

## Implementação e correções

1. A consulta agora usa `search`, página 0 com tamanho 10, `comEstoque`, filtros suportados e `nome,asc/desc`; peças substitutas não são exigidas por padrão.
2. Busca por texto, código de barras e código interno usa o campo selecionado. Situação `Ativado`, `Desativado` e `Todos` corresponde à API.
3. A listagem e os detalhes distinguem carregamento, vazio e falha e permitem retry. Paginação e filtros permanecem ao abrir uma peça e voltar.
4. O detalhe lê estoque e movimentações pelas APIs existentes, interpreta aplicações legadas e serializadas, resolve códigos de substitutas e honra a aba informada na URL. Nenhuma escrita é oferecida nesta rota.
5. O painel de filtros usa overlay com foco modal, Escape/backdrop, retorno de foco e reset; colunas e tela cheia também funcionam.
6. `ProdutoService` antes forçava `ativo=true` ao criar e atualizar, impossibilitando testar/desativar produtos pela API. Agora respeita `false` explícito e mantém o padrão ativo quando o campo é omitido.
7. A leitura `GET /v1/estoques/empresa/{empresaId}/produto/{produtoId}` aceitava tenant arbitrário. `EstoqueService` agora valida o tenant da sessão. Testes de integração confirmam leitura própria e bloqueio A→B para estoque e movimentações.
8. Não foi necessária migration. Nenhum `.env`, token ou dado de sessão foi versionado.

## Teste e validação final

- PostgreSQL DEV 16.16: autenticado, `SELECT 1`, 30 migrations Flyway aprovadas até V385; API readiness e Angular disponíveis.
- Build Angular DEV: aprovado em 65,632 s; sem erros de compilação. Permanecem avisos preexistentes sobre `baseline-browser-mapping` e imports Sass, fora do escopo desta tela.
- Empacotamento Spring Boot DEV: aprovado após a correção de tenant, 6,348 s.
- `ProdutoTenantIntegrationTest` com Testcontainers: 5 aprovados, 0 falhos/erros/ignorados; 42,586 s de testes e 49,268 s de Maven.
- Playwright final direcionado à rota, com login real pelo formulário: 5 aprovados incluindo setup de autenticação, 0 falhos, 0 ignorados e 0 instáveis; 39,724 s. Cobriu carregamento/lista vazia/erro/retry, parâmetros reais, dados sintéticos limpos em `finally`, estoque persistido 4,50, aplicações legadas/serializadas, substituta, compras vazias reais, acessibilidade axe e larguras 320/768/1440 para listagem, filtros e detalhe.
- `bash scripts/dev/health.sh --codex-cloud --saas-only`: aprovado em 1 s.
- Verificação após a execução encontrou zero produtos DEV com prefixos de massa `QACP`/`QACPD`.
- Reutilizada a evidência de segurança de Produtos somente para os contratos idênticos de autenticação/listagem/detalhe de produtos; a rota de estoque foi testada agora com tenant próprio e cruzado no Testcontainers.
- Relatório Playwright bruto em `FrontEnd/test-results/results.json` é saída local ignorada, não artefato versionado. Evidência resumida e reproduzível está em `evidencias/execucao-2026-12-03.json`.

## Homologação

As 42 seções foram avaliadas por aplicabilidade. Seções 02, 11, 16, 18, 33, 34 e 35 permanecem justificadamente não aplicáveis no catálogo. A matriz individual tem 16 controles aplicáveis `APROVADO`, 1 `NÃO APLICÁVEL` (CP-17 sem SLO/perfil de volume aprovado) e nenhum pendente, reprovado ou bloqueado. Isso corresponde a 100% dos controles aplicáveis desta rota, sem declarar meta de desempenho inexistente nem homologar outros módulos.

Checkpoint validado antes do commit. Branch `neritech/master`; SHA base `29f30163e98a8a554881742076e420d97f5aa1a1`. Alterações locais preexistentes em `Backoffice/next-env.d.ts`, `PortalCliente/next-env.d.ts`, `landpage/next-env.d.ts` e `Backoffice/tsconfig.tsbuildinfo` continuam fora do escopo e não serão incluídas.
