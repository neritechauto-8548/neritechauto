# Homologação — Ajustes de estoque

## Identificação e baseline

- Alvo: `Ajustes de estoque`, menu `Peças & Estoque` e rota existente no menu `/correcoes-estoque`.
- Branch: `neritech/master`.
- SHA base confirmado: `b78fa2b5` (`docs(qa): confirm published inventory checkpoint`).
- Ambiente: Codex Cloud DEV, PostgreSQL 16.16 (`nerisys`, schema `public`), backend Spring Boot e Angular SaaS.
- Não havia checkpoint/matriz anteriores para Ajustes de estoque. O checkpoint de Inventários permanece independente.
- Verificação DEV em 2026-12-03: PostgreSQL autenticado, `SELECT 1`, 30 migrations válidas até V385, API e Angular saudáveis; duração aproximada 1 s.
- Estado Git inicial: arquivos locais não relacionados em `Backoffice/next-env.d.ts`, `PortalCliente/next-env.d.ts`, `landpage/next-env.d.ts`, imagens de Compras e `Backoffice/tsconfig.tsbuildinfo`; preservados fora do stage.

## Análise de escopo

- `FrontEnd/public/data/menu.json` e o menu padrão do bootstrap registravam a rota como desabilitada; não havia rota Angular nem tela de correção.
- O backend já possui `AJUSTE`, `movimentacoes_estoque`, `estoques` e permissões `perm_correcao_estoque_correcao_estoque` e `perm_pecas_visualizar_estoques`.
- A criação genérica de movimentos persiste o registro, mas não altera o saldo para `AJUSTE`; movimentos de entrada/saída alteram `estoques` sem manter `produtos.quantidade_estoque`, que também é consumido por Inventários. Isso causa divergência nas fontes de saldo.
- Decisão operacional implementada: a correção informa o novo saldo físico contado. O backend calcula a diferença, registra `AJUSTE` com quantidade absoluta da diferença e subtipo de acréscimo/redução, exige motivo, atualiza os dois saldos na mesma transação e atribui o usuário autenticado. O lançamento é imutável; correções posteriores são novos lançamentos.
- Dependências diretas: cadastro de produtos/insumos, persistência de saldo e histórico de movimentações, Inventários e fluxos que registram entrada/saída.
- Fora do escopo: transferências entre empresas/localizações, recebimento de compras, ciclo de Inventário, lançamentos financeiros, relatórios/exportações e integrações externas.
- Nenhuma migration é prevista: o schema existente contém quantidade anterior, atual, motivo, autor, produto e empresa.

## Aplicabilidade do catálogo de 42 seções

Consultar `aplicabilidade-42-secoes.csv`. As 42 seções permanecem referência; foram selecionados critérios aplicáveis a esta tela, sem expandir a execução a outros módulos. Seções não aplicáveis têm justificativa individual.

## Funcionalidades mapeadas

1. Navegar pelo menu e abrir a rota protegida.
2. Buscar e selecionar peça ou insumo da empresa autenticada.
3. Informar novo saldo físico e motivo; visualizar saldo atual e diferença.
4. Rejeitar dados inválidos, ajuste sem mudança ou referências de outra empresa.
5. Persistir saldo e movimento de auditoria de forma atômica.
6. Listar histórico de ajustes paginado e ordenado.
7. Comunicar carregamento, vazio, sucesso e falha.
8. Usar a tela por teclado e em resoluções móveis e desktop.

## Matriz de rastreabilidade

Ver `matriz-ajustes-estoque.csv`. Controles iniciais estão `PENDENTE` até execução das respectivas evidências. IDs AJ-01 a AJ-10 serão mantidos.

## Próximo passo

Implementar a rota, tela, endpoints de opções/histórico/criação com permissão e isolamento por tenant; corrigir a sincronização dos saldos nas movimentações comuns; criar testes direcionados backend e Playwright; atualizar resultados e seguir controles independentes.

## Parecer atual

**EM EXECUÇÃO — ainda sem homologação.** Não há controles aprovados ou testes executados para este alvo neste checkpoint.
