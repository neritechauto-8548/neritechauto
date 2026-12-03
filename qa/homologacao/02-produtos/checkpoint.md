# Homologação de Produtos — checkpoint

## Retomada e escopo

- Tela homologada: **Peças / Produtos**, listagem `/produtos-servicos/estoque`, formulário de cadastro/edição e detalhe `/produtos-servicos/produto/:id`.
- Dependências diretas: API `/api/v1/produtos`, autenticação e tenant, PostgreSQL, fotos do produto, auditoria, estoque e relacionamentos exibidos no detalhe.
- Insumos, compras/cotações como módulos, catálogo Fraga e outros fluxos SaaS ficam fora do escopo, salvo quando usados por uma ação da tela Produtos.
- Branch `neritech/master`; HEAD de retomada `b83f2463c7bb9aa58a7b97b057b4044e8def16cf`.
- PostgreSQL DEV `127.0.0.1:5434/nerisys`, PostgreSQL 16.16. Flyway validou 30 migrations até V385, sem migration pendente. API readiness e rota Angular responderam HTTP 200. Os registros sintéticos foram removidos; a consulta final encontrou zero linhas QA.

## Aplicabilidade das 42 seções

Aplicáveis: **01, 03–15, 17–33, 35–42**, somente nos critérios relacionados à tela, regras de negócio e dependências diretas.

Não aplicáveis:

- **02 · Perfil profissional:** orientação de execução, sem comportamento verificável de Produtos; permissões reais estão cobertas no controle PROD-012.
- **16 · Jornadas operacionais completas:** OS, vendas, compras e financeiro extrapolam a tela; vínculos mostrados em detalhe foram verificados.
- **34 · Integrações externas:** catálogo Fraga não está configurado e o cadastro manual não depende dele; não há chamada externa necessária ao fluxo validado.

## Implementações e correções

- Corrigido o filtro da listagem para manter produtos quando campos opcionais são `NULL`.
- Cadastro/edição passou a expor e mapear dados fiscais, preços, estoque, localização, lote e validade. Valores retornam pela API após persistência.
- Corrigido o mapeamento de CEST/fiscal no detalhe; estoque, colunas, ordenação e duplicação preservam os valores esperados.
- Importação CSV passou a persistir os produtos; exportação CSV, relatório e etiquetas foram verificados.
- Upload de foto valida tipo, conteúdo e limite de 2 MiB, verifica tenant antes da escrita e remove arquivo obsoleto ou de produto excluído.
- Erro de carregamento da listagem deixou de parecer lista vazia; agora é anunciado, com botão para tentar novamente.
- Corrigido contraste no tema escuro da tela e nos cabeçalhos da tabela; campos do formulário receberam nomes acessíveis e contraste suficiente.
- Remoção de produto com vínculo fiscal é recusada com HTTP 409 e preserva produto e referência. Exclusão de tenant alheio é recusada.

## Evidências executadas nesta retomada

- Playwright Chromium com autenticação sintética real do DEV: **7/7 aprovados, 0 falhas, 55,3 s**. Cobre listagem, filtro, segurança/tenant, CSV, paginação, validação, criação, edição, detalhe, estoque, fiscal, aplicações, substitutas, compras, duplicação, PDF/etiquetas e colunas. Ver [regressão final](evidencias/playwright-regressao-final.json).
- Auditoria direcionada `@axe-core/playwright` WCAG 2.1 A/AA na listagem e formulário: **0 violações nas duas regiões**, foco teclado busca→filtrar, estados carregando/vazio/erro/repetição e layout em 320 px. Listagem também foi verificada em 768 e 1440 px. Ver [acessibilidade](evidencias/acessibilidade-wcag.json).
- `ProdutoTenantIntegrationTest` com Testcontainers PostgreSQL 16: **4/4 aprovados, 0 falhas, 40,40 s de testes; 45,927 s Maven**. Inclui CRUD, filtros com nulos, auditoria, permissões por ação, tenant, foto e exclusão protegida por FK. Ver [integração PostgreSQL](evidencias/backend-postgresql.json).
- Bundle DEV Angular recompilado sem erro; último tempo incremental observado 7,073 s. Build Maven/teste direcionado também compilou o backend. Não foi executado build de produção. Ver [builds DEV](evidencias/builds-dev.json).
- Não foi encontrado SLO de latência nem volume esperado aprovado para Produtos. PROD-018 é **NÃO APLICÁVEL**, com justificativa em [aplicabilidade de desempenho](evidencias/desempenho-aplicabilidade.json); nenhum limite foi inventado.

## Achado fora do escopo da tela

Uma auditoria exploratória do documento inteiro, além dos componentes Produtos, reportou dois alvos de foco CDK ocultos e diferença entre texto visível e nome acessível no acionador global de busca. A auditoria local da tela não os reproduziu; esses elementos pertencem ao shell compartilhado e foram registrados como acompanhamento externo, sem alterar outros módulos.

## Estado da matriz

- Total final: **21 controles**; **20 APROVADOS**, **0 PENDENTES**, **1 NÃO APLICÁVEL**, **0 REPROVADOS**, **0 BLOQUEADOS**.
- Os **20 controles aplicáveis estão aprovados**. PROD-021 confirmou publicação em `origin/neritech/master` do commit `13f85391171558ec6160efc60f324267b63ab185`.
- O controle PROD-018 é não aplicável por falta de SLO ou perfil de volume documentado; isso não é contado como aprovação.
- Os arquivos preexistentes fora do escopo continuam sem stage: `Backoffice/next-env.d.ts`, `PortalCliente/next-env.d.ts`, `landpage/next-env.d.ts` e `Backoffice/tsconfig.tsbuildinfo`.

## Fechamento

O commit `13f85391171558ec6160efc60f324267b63ab185` foi confirmado no remoto `origin/neritech/master` por `git ls-remote`. A homologação dos controles aplicáveis foi concluída. Alterações preexistentes de Backoffice, PortalCliente e Landing Page permaneceram fora do commit.
