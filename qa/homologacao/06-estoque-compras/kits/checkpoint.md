# Homologação — Kits

## Identificação

- Tela: Kits (`/kits`), SaaS Backoffice.
- Branch: `neritech/master`.
- Baseline: `c2257885` (`docs(produtos): finalize published QA checkpoint`).
- Início desta homologação: 2026-12-03.
- Ambiente: DEV local do Codex Cloud; PostgreSQL `nerisys`, migrations Flyway até V385.
- Executor: autenticação real de administrador DEV e Playwright Chromium.
- Estado inicial: nenhum checkpoint, matriz ou teste dedicado de Kits. A tela não tem kits, peças ou serviços ativos na base DEV.

## Escopo e aplicabilidade

Inclui a listagem, busca, paginação, relatório de Kits, criação, composição com peças e serviços, validações de campos, edição, exclusão, permissões, isolamento por empresa, persistência/transação, estados de erro/carregamento, acessibilidade e responsividade da tela e de suas dependências diretas.

Fora do escopo: fluxos de ordens de serviço/vendas/estoque que consomem Kits, módulos independentes de Peças e Serviços, integração externa e homologação geral do SaaS. O catálogo de Peças e Serviços será usado somente como dependência para compor Kits. Nenhuma migration é presumida necessária; as tabelas e constraints já existem em V1.

## Método

As 42 seções da metodologia são catálogo de conhecimento. Os critérios aplicáveis estão individualizados na matriz. Seções sem comportamento ou dependência direta nesta tela não viram testes artificiais: 02 (perfil profissional não é regra do produto), 10 (a tela não recebe documentos brasileiros), 16 (jornadas ponta a ponta de OS/venda/financeiro são consumidores fora do escopo), 26 (Kits não contém dados pessoais e não há histórico individual exigido; metadados genéricos são infraestrutura compartilhada) e 34 (nenhuma integração externa direta identificada). A seção 33 de desempenho é registrada como NÃO APLICÁVEL enquanto não houver SLO ou perfil de volume aprovado para Kits; não será inventada uma meta.

## Verificação do ambiente

- `scripts/dev/health.sh --codex-cloud --saas-only`: aprovado em 2026-12-03; PostgreSQL respondeu `SELECT 1`, Flyway leu 30 migrations até V385 sem pendências, API e Angular responderam. Duração total reportada: 1 s.
- Consulta somente leitura DEV: 0 kits, 0 itens de kit, 0 peças ativas, 0 serviços ativos. Massa de teste será criada e limpa por testes isolados, sem recriação do banco.
- Evidência: `evidencias/ambiente-dev.json`.

## Evidências e execução

- Matriz: `matriz-kits.csv`.
- Evidências geradas nesta homologação: `evidencias/` e relatório Playwright em `FrontEnd/playwright/results/` (não versionar sessões/segredos).
- Regressão final: autenticação real mais as 7 specs da tela Kits, 8 testes no total, 8 aprovados, 0 falhas/instáveis, duração da suíte 41,5 s. O teste de seleção também cobre selecionar todos, remover item e expandir/recolher detalhes.
- Integração backend: os dois métodos da classe de teste aprovados em PostgreSQL Testcontainers; consulta pós-E2E confirmou a base DEV sem massa temporária. Evidências detalhadas em `evidencias/execucao-2026-12-03.json`.
- Achados confirmados no baseline: `KitService.listar` fixa `page=0,size=100` e a UI não mostra paginação embora a API retorne `Page`; o botão “Relatórios” exporta somente uma coluna CSV apesar de existir `/relatorios/kits`; falhas no catálogo são gravadas no erro geral, que não é exibido no drawer de seleção; o único campo “Descrição” pode ser ocultado; o botão “Incluir” não fica desabilitado sem seleção.

## Checkpoint atual

Etapa 1 — Analisar: concluída. Ambiente DEV saudável, escopo delimitado e aplicabilidade das 42 seções registrada em `evidencias/aplicabilidade-42-secoes.csv`.

Etapas 2 a 5 — Implementar e corrigir, testar e retestar, validar e homologar: concluídas para os controles aplicáveis. A matriz contém 17 controles APROVADOS e um NÃO APLICÁVEL, sem pendências, reprovações ou bloqueios.

Correções implementadas: paginação real da listagem com busca persistida e retorno à página 0; ação Relatórios conectada ao relatório completo e PDF existente; estados independentes de carregamento/erro/retry do catálogo; erro e loading da listagem com semântica acessível; descrição obrigatória na tabela; botão Incluir inativo sem seleção; contraste do tema escuro e nome acessível para a pesquisa no catálogo.

Validação final: build Angular development aprovado; regressão Playwright delimitada à tag `@kits` executou o setup real e 7 specs (8 testes no total) com 8 aprovados, 0 falhas, 0 instáveis, em 41,5 s. A integração backend com PostgreSQL Testcontainers cobriu os dois métodos da classe: o caso de validação passou na execução da classe e o caso CRUD/tenant/permissões/cascata foi retestado isoladamente após corrigir apenas um fixture de rota. Evidências detalhadas: `evidencias/execucao-2026-12-03.json`.

A massa E2E criada na base PostgreSQL DEV foi removida em `finally`; consulta após a suíte confirmou 0 kits, 0 itens de kit, 0 peças ativas e 0 serviços ativos. Sem migration necessária. Nenhum bloqueio técnico aberto.

## Parecer

HOMOLOGADO para o escopo da tela Kits. 100% dos 17 controles aplicáveis estão aprovados; KITS-17 e as seções 02, 10, 16, 26, 33 e 34 são não aplicáveis com justificativas registradas e não contam como aprovação. Build, autenticação real, Playwright, persistência DEV, backend isolado, relatório PDF, segurança/tenant, Axe e breakpoints têm evidência. Nenhum defeito ou bloqueio aplicável permanece.

Próxima ação operacional: registrar commit incremental na `neritech/master` e publicar a branch se o remoto aceitar, sem incluir as alterações locais preexistentes de Backoffice, PortalCliente ou Landing Page.
