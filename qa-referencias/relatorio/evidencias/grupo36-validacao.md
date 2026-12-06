# Grupo 36 — Estoque mínimo: validação DEV

**Data:** 2026-12-06 UTC
**Branch:** `neritech/master`
**Resultado:** parcial — 18/21 aprovados, 1 reprovado, 2 bloqueados e nenhum pendente.

## Ambiente e execução

PostgreSQL DEV 16.16 (`127.0.0.1:5434/nerisys`), Spring Boot `:8080`, Angular `:4200`; login Playwright real. Banco respondeu `SELECT 1`; Flyway validou 31 migrations até 386, sem aplicar migration. Nenhum ambiente HML/PRD foi usado.

Cada runner confirmou zero marcadores iniciais, fixture temporária com 1.012 produtos/1.011 saldos/0 movimentos e cleanup final `0|0|0`. Os dados de teste foram sintéticos e vinculados ao prefixo QA36.

## Resultados

- API + autenticação: 2/2 em 17,4 s. Igual ao mínimo, abaixo do mínimo, diferença, mínimos zero/nulo, ausência de saldo, tipo, ativo/inativo, filtros, combinações inválidas, SQL parametrizado, isolamento A/B e 403 passaram.
- Interface + autenticação: 2/2 em 15,6 s. Resultado, estado vazio, erro, reset, Axe, foco de teclado, oito larguras, CSV e downloads foram verificados.
- PDF + autenticação: 2/2 em 16,9 s no reteste final. Linhas, valor/diferença, coluna Situação, `%PDF`, ausência de `null` e mensagem vazia passaram.
- Volume + autenticação: 2/2 em 14,0 s; 1.000 itens, API 1.717 ms, renderização 877 ms.
- Maven package passou; JRXML validado como XML. Nenhuma migration foi aplicada.

## Correções e defeitos

- Neutralização de fórmula CSV para strings que começam com `=`, `+`, `-` ou `@` após espaços/controles.
- JRXML agora contém coluna Situação, layout espaçado e mensagem explícita para lista vazia. Teste confirma saída textual após ajuste.
- Contraste secundário, landmarks e região focável melhorados. Consulta aguarda as opções da empresa antes de liberar Visualizar.
- Restaurado `@Input() empresaId`, requerido pelo template hospedeiro. Teste de faixa foi restrito ao prefixo QA36 para não misturar um registro de QA permanente do DEV.
- **REPROVADO — cabeçalho PDF:** a extração final não contém título, empresa nem totais, embora imprima as linhas e a coluna Situação. A causa recorrente Jasper já atingiu limite de três tentativas nos grupos anteriores; não repetida.

## Bloqueios

- **Multiempresa:** sem política comprovada, seleção segue restrita à empresa autenticada.
- **Comparação visual:** as duas imagens originais do inventário não estão no workspace (caminhos Windows/OneDrive). Capturas DEV não são tratadas como substitutas.

## Evidências

- Matriz: `qa-referencias/relatorio/matriz-requisitos.csv` (21 controles independentes).
- Aplicabilidade: `qa-referencias/relatorio/evidencias/grupo36-aplicabilidade-42-secoes.csv` (36 aplicáveis, 6 não aplicáveis justificados).
- Spec: `FrontEnd/tests/10-relatorios/central-relatorios/estoque-minimo.spec.ts`.
- Runner: `scripts/dev/test-relatorio-estoque-minimo.sh`.
- Fixtures: `qa-referencias/relatorio/fixtures/grupo36-criar.sql` e `grupo36-limpar.sql`.
- PDFs, texto, CSV, métrica e capturas permanecem em `FrontEnd/playwright/artifacts/relatorio-estoque-minimo-36-*` localmente, fora do commit.

**Próximo grupo:** 37 — Peças.
