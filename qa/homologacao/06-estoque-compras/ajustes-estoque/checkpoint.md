# Homologação — Ajustes de estoque

## Identificação e baseline

- Tela: `Ajustes de estoque`, opção do grupo `Estoque & Compras`, rota `/correcoes-estoque`.
- Branch: `neritech/master`.
- SHA base antes da implementação: `b78fa2b5`. Checkpoint inicial publicado em `60ba6be5`.
- Implementação homologada e publicada em `deb24740` na `origin/neritech/master`.
- Ambiente exclusivo DEV: PostgreSQL 16.16 (`nerisys`, schema `public`), Spring Boot com perfil `dev`, Angular e Playwright.
- Health final: PostgreSQL respondeu `SELECT 1`; Flyway validou 30 migrations até V385; API e Angular saudáveis. A inicialização necessária à última rodada levou 83 s.
- Arquivos locais não relacionados de Next.js, imagens de Compras e `Backoffice/tsconfig.tsbuildinfo` foram preservados e ficaram fora do stage.

## Continuidade — remoção do item de Transferências

- Em 2026-12-03, foi removido o item desabilitado `Transferências de estoque` do menu principal e do menu fallback. A opção ativa `Ajustes de estoque` e a rota protegida `/correcoes-estoque` permanecem disponíveis.
- Playwright DEV direcionado: 3 testes aprovados, 0 falhas, 0 ignorados, 0 instáveis. O fluxo autenticado confirma que o link de Transferências não aparece e que Ajustes continua navegável.
- PostgreSQL DEV, backend e frontend foram reutilizados/inicializados pelo runner; a rodada terminou em 107 s incluindo inicialização. Sem migration necessária.
- A matriz de Ajustes permanece 10/10 aprovada; esta alteração de navegação não muda seus critérios funcionais. Ver `evidencias/execucao.json`.

## Análise e decisão funcional

- A opção de menu estava desabilitada e não havia rota nem tela.
- `Produto.quantidadeEstoque` não é uma coluna gravável: é uma fórmula que soma `estoques.quantidade_atual`. A tabela `estoques` é a fonte do saldo usado pelo cadastro e Inventários.
- O fluxo anterior de movimentação atualizava o saldo para entradas e saídas, mas o tipo `AJUSTE` apenas registrava movimento. Por isso uma correção não alterava o saldo efetivo.
- O ajuste recebe o saldo físico contado. O serviço calcula a diferença, bloqueia a linha de estoque antes de ler o saldo anterior, rejeita saldo ambíguo com múltiplas linhas e grava a correção e o novo saldo na mesma transação. Se ainda não existir linha, bloqueia o produto antes de criar a linha de estoque.
- A entidade Produto reflete o novo total pela fórmula do banco; não há gravação fictícia de saldo em Produto. Entrada e saída continuam atualizando a fonte `estoques`, com saldo anterior e atual registrados no movimento.
- A correção exige motivo e usuário autenticado da empresa. Cada lançamento é imutável; uma retificação cria um novo movimento.
- Não foi necessária migration.

## Escopo

Dependências verificadas: produtos e insumos ativos da empresa, saldos de estoque, histórico de movimentações, autenticação e permissão, inventários e movimentos de entrada/saída.

Transferências, recebimento de compras, ciclo de inventários, financeiro, relatórios/exportação e integrações externas ficaram fora do escopo. A matriz `aplicabilidade-42-secoes.csv` mantém 42 seções como catálogo; 39 critérios foram aplicáveis e 3 tiveram justificativa de não aplicabilidade.

## Implementação

- Menu ativo protegido por permissão, rota Angular e tela responsiva com pesquisa, saldo atual, diferença calculada, formulário, feedback e histórico paginado.
- Endpoints protegidos para opções, histórico e criação. O serviço limita a busca a produtos ativos do tenant, valida referências e registra autor e valores auditáveis.
- Entrada e saída sincronizam o registro de estoque que alimenta a fórmula do saldo do produto.
- Os testes de serviço cobrem aumento, redução, validação, ajuste sem variação e uso do saldo existente sob bloqueio concorrente.

## Evidências finais

- **Backend/JUnit:** `MovimentacaoEstoqueAjusteTest`, 5 testes aprovados, 0 falhas, 0 erros, 0 ignorados; 2,806 s no Surefire.
- **Frontend/guard:** `permission-guard.spec.ts`, Chrome Headless, 5 testes aprovados; build e execução em 18,88 s. Inclui negação quando falta permissão.
- **Playwright DEV:** 3 testes aprovados, 0 falhas, 0 ignorados, 0 instáveis; duração da suíte 17,1 s. Inclui autenticação real, navegação pelo menu, seleção por teclado, criação, persistência, histórico ordenado e paginado, no-op, validações, isolamento de tenant, responsividade e axe WCAG sem violações.
- **PostgreSQL DEV após a suíte:** fixture `QA-AJ-E2E-ESTOQUE` ativa; uma linha em `estoques`; saldo calculado pela soma = `0,00`, igual ao saldo restaurado; 12 movimentos de auditoria QA e 6 restaurações. Nenhum segredo foi incluído nas evidências.
- **Flyway e serviços:** 30 migrations validadas até V385, sem pendências. Nenhuma migration nova.
- **Diff:** `git diff --check` sem erros.
- Resumo sanitizado em `evidencias/execucao.json`; rastreabilidade por controle em `matriz-ajustes-estoque.csv`.

## Parecer

**HOMOLOGADO — 10/10 controles aplicáveis aprovados.** A regressão foi limitada aos caminhos alterados e às dependências diretas desta tela; não foi executada suíte global de módulos fora de escopo. Não há bloqueios conhecidos para Ajustes de estoque. Implementação, matriz e evidências estão publicadas em `deb24740`.
