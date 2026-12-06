# Grupo 32 — Validação do relatório Curva ABC de compras

**Data:** 2026-12-06
**Branch:** `neritech/master`
**Resultado:** parcial — 16/19 controles aprovados, 2 bloqueados e 1 reprovado. Nenhum controle aplicável ficou pendente.

## Ambiente e fixture

- Ambiente Codex Cloud conectado; PostgreSQL DEV 16.16 em `127.0.0.1:5434/nerisys`, Spring Boot em `:8080` e Angular em `:4200` responderam aos health checks.
- PostgreSQL autenticado respondeu `SELECT 1`. Flyway validou 31 migrations, versão mais recente 386; o runner não executou migrations.
- Login Playwright pelo formulário real. Testes executaram somente no ambiente DEV.
- Fixture sintética: 8 lançamentos e 1.007 itens, incluindo amostras A/B/C, dois marcadores de data, isolamento de tenant e 1.000 descrições de performance. O cleanup terminou em `0|0` lançamentos/itens QA.
- Nenhum `.env`, credencial, token ou estado de sessão foi adicionado aos artefatos versionados.

## Resultados

| Controle | Resultado observado | Status | Evidência |
|---|---|---|---|
| Intervalo de lançamento e referência lançamento/emissão | Marcadores separados por data foram retornados pelo campo escolhido | APROVADO | `curva-abc-compras.spec.ts` |
| Validação de parâmetros | Intervalo invertido, referência/classificação desconhecida e empresa externa retornaram HTTP 400 | APROVADO | `curva-abc-compras.spec.ts` |
| Quantidade e valor ABC | Grupos A/B/C e participações 85%/10%/5%; acumulados 85%/95%/100% | APROVADO | `curva-abc-compras.spec.ts` |
| Agrupamento e analítico | Descrições não vinculadas normalizadas; 3 resumos e 4 detalhes com fornecedor/documento | APROVADO | `curva-abc-compras.spec.ts` |
| Tenant e permissão | Usuários A/B isolados; Admin autorizado; anônimo e ator autenticado sem autoridade retornaram 403 | APROVADO | Playwright API, login real |
| Interface e estados | Rota/título, consulta, reset, vazio e erro HTTP 500 verificados | APROVADO | Playwright UI |
| Acessibilidade e responsividade | Axe sem violações; foco de teclado; 8 larguras entre 320 e 1920 px sem overflow | APROVADO | Playwright UI |
| Performance | 1.000 itens; API 306 ms e consulta/renderização 590 ms, abaixo de 2.000/5.000 ms | APROVADO | `relatorio-curva-abc-compras-32-performance.json` |
| PDF com dados | PDF real válido, com conteúdo A/B/C, fornecedor, detalhe, percentuais 85/95 e sem literal `null` | APROVADO | `relatorio-curva-abc-compras-32.pdf`; texto extraído |
| PDF vazio | PDF válido com mensagem de ausência de itens, sem literal `null` | APROVADO | `relatorio-curva-abc-compras-32-vazio.pdf`; texto extraído |
| Template Jasper | Compilação e PDFs preenchido/vazio passaram; teste unitário 1/1 | APROVADO | `CurvaAbcComprasJasperTemplateTest` |
| Cabeçalho PDF | Título, nome da empresa, período e total de produtos não aparecem na saída extraída | REPROVADO | `relatorio-curva-abc-compras-32.txt`; teste Playwright de PDF |
| Seleção multiempresa | API permite apenas a empresa do `TenantContext`; política para seletor adicional não comprovada | BLOQUEADO | Controller, teste de empresa externa e referência inventariada |
| Comparação visual | Original PNG/PDF está em caminho Windows não montado; capturas DEV existem em 390/1440 px | BLOQUEADO | `inventario.csv`; capturas locais |

## Execução e correções

O teste dirigido API/UI/performance passou com 4/4 cenários, 26,8 s no Playwright, e confirmou cleanup sem resíduos. A checagem de permissão foi acrescentada ao cenário API existente e retestada com login real; setup mais API passaram 2/2 em 17,5 s. O teste de performance também passou isoladamente (2/2 incluindo setup). Uma tentativa com expressão ancorada não selecionou testes; o runner removeu a fixture, e a expressão corrigida executou o cenário com sucesso.

O template JRXML foi ajustado para ocultar campos analíticos nulos. O teste Jasper dirigido aprovou e o PDF extraído não contém `null`. A falta de cabeçalho reproduz a falha já documentada no Grupo 31. Como três tentativas anteriores da mesma causa não geraram uma hipótese nova, não foi repetido esse ciclo; o critério permanece reprovado, sem aprovação presumida.

## Escopo e arquivos

A matriz REL-32 contém 19 critérios objetivos e independentes. O seletor multiempresa e a comparação com referências são bloqueios explícitos; o cabeçalho é uma reprovação observada. Não foi executada regressão integral dos demais relatórios, pois as alterações cobertas são locais ao Grupo 32.

- Testes: `FrontEnd/tests/10-relatorios/central-relatorios/curva-abc-compras.spec.ts`; `backend/src/test/java/com/neritech/saas/relatorios/CurvaAbcComprasJasperTemplateTest.java`.
- Runner/fixture: `scripts/dev/test-relatorio-curva-abc-compras.sh`; `qa-referencias/relatorio/fixtures/grupo32-criar.sql`; `grupo32-limpar.sql`.
- Artefatos locais: `FrontEnd/playwright/artifacts/relatorio-curva-abc-compras-32-*`.
- Catálogo de aplicabilidade: `grupo32-aplicabilidade-42-secoes.csv`.
