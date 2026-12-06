# Grupo 34 — Entrega de materiais: homologação dirigida

**Data:** 2026-12-06 05:28 UTC
**Branch:** `neritech/master`
**Base de código:** `ff5d8fc8`
**Resultado:** parcial; **12/15 controles aprovados (80%)**, 1 reprovado, 2 bloqueados, 0 pendentes. A homologação integral não está aprovada.

## Ambiente e dados

- PostgreSQL DEV 16.16 em `127.0.0.1:5434/nerisys`, Spring Boot no `:8080` e Angular no `:4200` estavam saudáveis. Flyway validou 31 migrations até a versão 386. Nenhuma migration foi executada.
- Playwright usou login real DEV. Fixture sintética: 2 produtos, 5 operações e 1.005 itens. Runner confirmou contagem inicial zero e limpeza final `0|0|0`; nenhuma credencial ou sessão foi versionada.
- Todas as consultas e medições ocorreram exclusivamente em DEV.

## Resultados confirmados

- **API e regras:** entrega, devolução, consumo líquido e valores; agrupamento por funcionário/data; filtros por funcionário, estoquista e O.S.; parâmetros inválidos; isolamento A/B; chamadas anônimas e ator sem permissão (403). O cenário API passou em 11,3 s na execução dirigida.
- **Interface:** login, opções, consulta, tabela, reset, estado vazio e erro HTTP 500. A correção de parâmetros opcionais evita enviar `undefined`. Axe passou em estados com dados e vazio; foco da região e sequência de teclado passaram.
- **CSV:** download com BOM e colunas verificadas; valor iniciado por `=` foi prefixado com apóstrofo (`'=QA34_FORMULA`).
- **PDF:** botão baixa resposta HTTP 200 com MIME `application/pdf` e assinatura `%PDF`. O texto extraído contém dados tabulares, datas, quantidades e valores, sem `null`. O PDF vazio traz `Nenhum registro no período informado.`. O teste Jasper direcionado passou (2 testes). No reteste específico, o cenário PDF e o setup executaram em 12,2 s: setup passou; o caso PDF reprovou somente nas seis expectativas de cabeçalho, e as verificações de linhas, PDF vazio e limpeza passaram.
- **Responsividade:** sem overflow a 320, 375, 390, 768, 1024, 1280, 1440 e 1920 px.
- **Performance:** 1.000 linhas exatas; API em 303 ms e renderização em 722 ms, abaixo de 2.000 ms e 5.000 ms.
- **Rodada de reteste:** o comando `RELATORIO_ENTREGA_MATERIAIS_GREP='REL-34 UI|REL-34 performance' bash scripts/dev/test-relatorio-entrega-materiais.sh` executou setup + 2 controles: **3/3 passaram em 18,1 s**. A etapa API já havia passado no ciclo dirigido anterior.

## Defeito e bloqueios

- **REPROVADO — cabeçalho PDF:** a extração do PDF de dados não contém nenhum dos seis campos esperados: título `Entrega de materiais`, empresa autenticada, período selecionado, agrupamento `Funcionário`, `Itens: 3` ou `Quantidade: 19`. As linhas tabulares e o PDF vazio existem. Foram feitas três tentativas na mesma causa Jasper (bandas `title`/`pageHeader`, `evaluationTime` e classes das expressões); todas produziram cabeçalho sem parâmetros. O limite definido pela skill foi atingido: não repetimos essa causa sem hipótese nova. Evidência: `FrontEnd/playwright/artifacts/relatorio-entrega-materiais-34.txt` e saída do cenário `REL-34 PDF` em `FrontEnd/test-results/` (local).
- **BLOQUEADO — multiempresa:** a referência mostra seleção adicional de empresas; não há política de autorização multiempresa comprovada. O seletor permanece limitado/desativado para a empresa autenticada. Tenant A/B continua isolado.
- **BLOQUEADO — comparação visual direta:** os caminhos fonte do inventário apontam para OneDrive/Windows e os arquivos originais não estão montados. As capturas DEV 390/1440 px não foram tratadas como substitutas da referência.

## Correções realizadas

- Corrigido o `GROUP BY` inválido na consulta `FUNCIONARIO_INSUMOS`.
- Parâmetros opcionais vazios deixam de ser enviados como `undefined`.
- CSV neutraliza fórmulas iniciadas por `=`, `+`, `-` ou `@`.
- Campos de data receberam fundo e esquema claro; Axe confirmou contraste após o ajuste.
- Teste de performance passou a selecionar exatamente o rádio de tipo de responsável, sem colisão com os nomes dos modelos.
- JRXML tinha fechamento XML inválido; foi corrigido. O PDF vazio agora imprime uma mensagem explícita. O teste Jasper direcionado de dados/vazio passou.

## Evidências

- Matriz objetiva: `qa-referencias/relatorio/matriz-requisitos.csv` — 15 controles REL-34 com status independente.
- Aplicabilidade: `grupo34-aplicabilidade-42-secoes.csv` — catálogo avaliado com justificativa por seção.
- Runner/fixtures: `scripts/dev/test-relatorio-entrega-materiais.sh`, `fixtures/grupo34-criar.sql`, `fixtures/grupo34-limpar.sql`.
- Testes: `FrontEnd/tests/10-relatorios/central-relatorios/entrega-materiais.spec.ts`; `backend/src/test/java/com/neritech/saas/relatorios/RelatorioEntregaMateriaisJasperTemplateTest.java`.
- Artefatos Playwright locais: `FrontEnd/playwright/artifacts/relatorio-entrega-materiais-34-*`. Não contêm segredos; ficam fora do commit conforme a política existente para artefatos de execução.

**Próximo grupo:** 35 — Estoque consolidado. Os controles aprovados de REL-34 não devem ser reexecutados sem alteração que possa afetá-los.
