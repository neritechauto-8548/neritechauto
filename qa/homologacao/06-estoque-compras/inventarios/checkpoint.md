# Homologação — Inventários

## Identificação e escopo

- Alvo: `/configuracoes/inventario` e `/configuracoes/inventario/:id/itens`.
- Branch: `neritech/master`.
- Baseline: `d365b84c`; checkpoint inicial: `792f2a9f`.
- Ambiente exclusivo de teste: DEV Codex Cloud, PostgreSQL 16.16, `nerisys`, 30 migrations Flyway aplicadas até V385.
- Aplicabilidade das 42 seções continua em `evidencias/aplicabilidade-42-secoes.csv`; seções fora de escopo não foram transformadas em testes.
- Mantidas sem stage as alterações preexistentes de Backoffice, PortalCliente, Landing Page e imagens fiscais de Compras.

## Implementação e correções

- Paginação e busca são server-side, com parâmetros de ordenação repetidos e suporte a código, descrição e ID.
- Isolamento por empresa foi aplicado às consultas e referências de inventário, item, produto e localização. Quantidade de sistema, status e usuário da contagem são derivados/validados no backend; totais são recalculados após escrita.
- DTOs validam limites, precisão, valores não negativos e período; endpoints recebem permissões de leitura e escrita e a rota requer autenticação/permissão.
- A UI mostra erros e sucessos, protege ações por permissão, impede edição de campos do ciclo sem regra confirmada, expõe labels acessíveis, seleciona localização pelo nome e suporta Enter nas ações testadas.
- Uma dependência direta foi corrigida: `localizacoes_estoque.usuarios_acesso` é `jsonb`, então o cadastro enviava `varchar` e falhava com 500. O mapeamento agora faz cast explícito; o fluxo de localização passou nos testes DEV.

## Evidências executadas

- Health DEV: PostgreSQL autenticado, Flyway consistente, API e Angular saudáveis. Dados temporários de teste removidos; verificação PostgreSQL posterior encontrou zero inventários/produtos/localizações com os prefixos de QA usados.
- Empacotamento Maven do backend após ajuste de `jsonb`: concluído. Angular DEV recompilou incrementalmente após as alterações de tela.
- Regressão final Playwright da tela: **7/7 aprovados, 0 falhas, 34,46 s** incluindo setup de autenticação real.
- Reteste direcionado final da interface com labels, teclado e toasts: **2/2 aprovados, 18,39 s**.
- Cobertura integrada: listagem, busca, paginação em 11 registros, CRUD de cabeçalho e itens, cancelamento e confirmação, campos principais, cálculos/totais, validações negativas e de tamanho/precisão, autenticação anônima, duas empresas, produto/localização cruzados e feedback visual.
- Detalhes e durações por execução: `evidencias/execucao.json`.

## Matriz e parecer

- 16 controles aplicáveis: **13 APROVADOS, 3 BLOQUEADOS, 0 PENDENTES, 0 REPROVADOS**. Não há controles `NÃO APLICÁVEL` nesta matriz.
- INV-04 bloqueado: não há regra aprovada de transições de ciclo e o backend força `PLANEJADO` na criação.
- INV-10 bloqueado: autenticação anônima e gates declarados foram verificados, mas DEV só dispõe de contas sintéticas ADMIN; falta credencial de usuário autenticado sem as permissões para provar negar cada ação.
- INV-13 bloqueado: exclusão atual é física com cascata de itens; regra de retenção/arquivamento não foi encontrada.
- A tela permanece **PARCIALMENTE HOMOLOGADA / NO-GO para homologação integral** até resolver esses três bloqueios. Não houve teste em HML ou PRD.

## Retomada

Próximos passos independentes: obter definição de ciclo de vida e retenção; provisionar credencial DEV de perfil sem permissões; reexecutar apenas controles bloqueados e a regressão final se houver mudança que a afete. Preservar a matriz e evidências deste checkpoint, sem repetir os sete testes aprovados quando código e ambiente permanecerem equivalentes.

## Git

- Commit de implementação, testes, matriz e evidências: `7079fb33` (`feat(estoque): implement inventory controls and QA`).
- Checkpoint versionado em commit documental incremental.
- Alterações locais fora do escopo permaneceram fora do stage e foram preservadas.
- Publicação de `neritech/master` em `origin` concluída por fast-forward a partir de `d365b84c`.
