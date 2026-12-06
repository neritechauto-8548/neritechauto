# Grupo 30 — Compras devolvidas: evidência de validação DEV

**Data:** 06/12/2026

**Parecer:** parcial; 14/22 controles aprovados, 7 bloqueados e 1 reprovado. Não homologado integralmente. Nenhum controle aplicável ficou pendente sem classificação.

## Escopo e implementação

Arquivos de aplicação: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioComprasDevolvidasController.java` e `FrontEnd/src/app/routes/relatorios/relatorio-compras-devolvidas/` (HTML/SCSS/TypeScript). O relatório consulta `itens_devolvidos_fornecedor`, `pedidos_fornecedor`, `fornecedores`, `produtos` e `creditos_fornecedor`, limitado ao `TenantContext`. O período usa a data de cadastro/lançamento. O crédito é somado por pedido e identificado como crédito registrado; não é tratado como desconto, utilização ou saldo. O controller valida datas e opções, rejeita filtros sem fonte de negócio e usa parâmetros SQL. A tela invalida resultados após alterar filtros, exporta CSV com proteção contra fórmulas e formato pt-BR, e apresenta erro pelo `MessageService` global. Nenhuma migration foi necessária.

## Ambiente verificado

- Cloud conectado; branch `neritech/master`.
- PostgreSQL DEV `127.0.0.1:5434/nerisys`, PostgreSQL 16.16, `SELECT 1` aprovado.
- Flyway: 31 migrations válidas, versão 386, nenhuma pendente. Nenhuma migration foi aplicada pelo runner.
- Backend e Angular responderam ao `scripts/dev/health.sh --codex-cloud --saas-only` (1 s); processos e portas 8080/4200 conferidos antes do uso.
- Backend Maven e Angular development build já haviam passado após a implementação da tela (5,8 s e 65,17 s; evidência anterior reutilizada, sem alteração do código de aplicação nesta retomada). Nesta etapa mudaram apenas spec Playwright, fixtures e evidências.

## Execuções

| Execução | Resultado | Duração observada |
|---|---|---:|
| Playwright API dirigido | Setup de autenticação real + API: 2/2 aprovados. Período, valores agregados, detalhe, crédito ausente, tenant A/B, parâmetros recusados e acesso anônimo (403). | 13,8 s |
| Playwright UI dirigido | Setup + UI: 2/2 aprovados. CSV/BOM/fórmula/moeda/data, PDF baixado válido, Axe zero violações, teclado, oito viewports, invalidação, intervalo inválido, resultado vazio e toast após falha 500 injetada. | 14,5 s |
| Playwright performance dirigido | Setup + cenário: 2/2 aprovados com 1.000 itens do PostgreSQL DEV. | 10,4 s |
| Regressão final do Grupo 30 | 4 aprovados e 1 teste reprovado: setup, API, UI e performance passaram; teste PDF falhou apenas nos quatro campos de cabeçalho ausentes. As assertions de dados, moeda e estado vazio passaram. | 30,8 s de testes; 32 s runner |
| Verificação/limpeza de fixture | Após cada runner, zero fornecedores, produtos, pedidos, devoluções e créditos QA residuais. | 0–1 s |

Métricas finais gravadas em `FrontEnd/playwright/artifacts/relatorio-compras-devolvidas-30-performance.json`: 1.000 itens; consulta API 179 ms; consulta e renderização da tabela 668 ms; PDF 801 ms. Os limites são, respectivamente, 2 s, 5 s e 5 s.

A tentativa inicial do teste anônimo esperava HTTP 401, mas a configuração real responde 403; a expectativa foi corrigida e o teste passou. A primeira execução do benchmark encontrou um gravador duplicado de métricas com variável removida; o harness foi corrigido, e o benchmark passou no reteste. Não houve falha correspondente no produto.

## Controles

Os 22 controles individuais estão na `matriz-requisitos.csv`; a aplicabilidade das 42 seções da metodologia está em `evidencias/grupo30-aplicabilidade-42-secoes.csv`.

- **Aprovados (14):** período de lançamento; isolamento tenant A/B; bloqueio anônimo; filtro CREDITADO; detalhe de itens; crédito agregado uma única vez; CSV; dados/estado vazio do PDF; acessibilidade/teclado; responsividade; performance; invalidação; vazio na UI; erro operacional na UI.
- **Bloqueados (7):** permissão negativa com usuário autenticado sem permissão; seleção multiempresa sem regra/autorização confirmada; data de emissão sem fonte persistida; DESCONTADO sem vínculo financeiro; crédito utilizado sem relação de aplicação; saldo disponível sem fonte; comparação visual sem arquivos originais acessíveis.
- **Reprovado (1):** cabeçalho Jasper sem título, empresa, período e contagem. O teste final confirma ausência dos quatro campos. A causa compartilhada recebeu três tentativas nos Grupos 27–29; nenhuma nova correção dessa mesma causa foi iniciada neste grupo.
- **Pendentes:** 0.

O PDF preenchido ainda contém fornecedor, compra, lançamento, itens, chave, valores `R$ 50,00`/`R$ 75,00` e nota explicativa. O PDF vazio contém “Nenhuma devolução encontrada”. Esses comportamentos passaram em controles próprios, embora o cabeçalho continue reprovado.

## Evidências

- Teste: `FrontEnd/tests/10-relatorios/central-relatorios/compras-devolvidas.spec.ts`.
- Runner seguro DEV: `scripts/dev/test-relatorio-compras-devolvidas.sh`.
- Fixtures isoladas: `fixtures/grupo30-criar.sql` e `fixtures/grupo30-limpar.sql`.
- CSV, PDFs, texto extraído, capturas e métricas: `FrontEnd/playwright/artifacts/relatorio-compras-devolvidas-30-*` (artefatos locais; sessões, credenciais e arquivos não relacionados não foram incluídos).

## Continuidade

Grupo 30 fica parcial até a correção do cabeçalho e a resolução das dependências listadas. O próximo controle independente do catálogo de Relatórios é o Grupo 31 — Cotação; não foi homologado nem iniciado neste registro.
