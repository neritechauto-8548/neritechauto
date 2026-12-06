# Grupo 31 — Validação do relatório de cotações

**Data:** 2026-12-06
**Branch:** `neritech/master`
**Resultado:** parcial; 12/17 controles aprovados, 3 bloqueados, 1 reprovado e 1 pendente.

## Ambiente e dados

- PostgreSQL DEV `127.0.0.1:5434/nerisys`, versão 16.16; conexão e `SELECT 1` aprovados.
- Flyway validou 31 migrations aplicadas, versão 386; nenhuma migration foi executada pelo runner.
- Backend Spring Boot em `:8080` e Angular DEV em `:4200` responderam aos health checks.
- Fixture sintética: antes `0|0|0|0`; após criação `2|6|1006|2` (fornecedores|cotações|itens|vínculos); cleanup final `0|0|0|0`.
- Nenhuma credencial, arquivo de sessão ou segredo foi incluído nas evidências versionadas.

## Resultados observados

| Controle | Resultado | Evidência |
|---|---|---|
| API: período, quatro modelos, estados, fornecedor/veículo, tenant A/B, entrada inválida e anônimo | APROVADO | `FrontEnd/tests/10-relatorios/central-relatorios/cotacoes.spec.ts`; teste API anterior a esta retentativa direcionada |
| UI/auth real, estados, CSV, PDF baixado, reset e invalidação | APROVADO | execução dirigida final: 2/2 (setup de autenticação + cenário UI), Playwright 12,1 s |
| Axe, teclado e responsividade | APROVADO | mesmo cenário UI; zero violações e 8 larguras sem overflow |
| CSV | APROVADO | `relatorio-cotacoes-31.csv`: BOM UTF-8, datas pt-BR, fórmula iniciada em `=` neutralizada e nenhuma linha do tenant B |
| Performance | APROVADO | `relatorio-cotacoes-31-performance.json`: 1.000 itens, API 555 ms, renderização 758 ms (limites 2.000/5.000 ms) |
| Jasper: conteúdo com dados/vazio | APROVADO | `RelatorioCotacoesJasperTemplateTest` 2/2; `relatorio-cotacoes-31.txt` contém grupos e linhas reais da fixture |
| Jasper: cabeçalho (título/empresa/período/total) | REPROVADO | `relatorio-cotacoes-31.txt` não contém esses campos; Playwright falha ao procurar título |
| Propostas, preço e vencedor | BLOQUEADO | schema do módulo não persiste ofertas/preços por fornecedor; menor preço responde 400 |
| Seleção multiempresa | BLOQUEADO | política de autorização multiempresa não encontrada; consulta segue TenantContext |
| Papel autenticado sem permissão | PENDENTE | Admin autenticado e anônimo (403) verificados; falta identidade QA restrita |
| Comparação visual | BLOQUEADO | imagens/PDF do inventário estão em caminho Windows não montado no workspace |

## Correção e limite de tentativas

A interface apresentava texto auxiliar com contraste baixo, os campos de data apareciam com fundo cinza escuro e a tabela com rolagem não recebia teclado. As correções elevaram o texto secundário para contraste legível, fixaram fundo branco/texto escuro e esquema claro nos campos, e tornaram a rolagem da tabela focável com indicador de foco. A análise Axe final passou sem violações. O teste de UI também valida reset para o primeiro dia do mês/hoje e invalidação dos resultados.

Para a ausência do cabeçalho Jasper foram feitas três tentativas: (1) mover conteúdo do título para o `pageHeader`; (2) mover dados do cabeçalho para a banda `columnHeader` e reajustar as linhas; (3) inspecionar `JasperPrint`/extração PDF após a geração, confirmando elementos presentes na definição mas texto vazio na saída. Nenhuma resolveu. As tentativas foram interrompidas segundo o limite de três correções da mesma causa. A alteração mantida apenas posiciona `<group>` antes de `<title>` para que o JRXML compile. O teste Jasper confirma dados e estado vazio, mas não aprova o cabeçalho.

## Reutilização e retestes

A API A/B e a medição de 1.000 itens foram preservadas de execuções aprovadas anteriores. A última alteração de apresentação foi coberta pela UI Playwright; não foi repetida a regressão de outros relatórios. O teste PDF não foi repetido após registrar a falha de cabeçalho, evitando um ciclo sem hipótese nova.

## Arquivos de evidência

- Playwright: `FrontEnd/tests/10-relatorios/central-relatorios/cotacoes.spec.ts`
- Runner DEV com fixture/cleanup: `scripts/dev/test-relatorio-cotacoes.sh`
- CSV: `FrontEnd/playwright/artifacts/relatorio-cotacoes-31.csv`
- PDFs com dados e via UI: `FrontEnd/playwright/artifacts/relatorio-cotacoes-31.pdf`, `relatorio-cotacoes-31-ui.pdf`
- Texto extraído: `FrontEnd/playwright/artifacts/relatorio-cotacoes-31.txt`
- Desempenho: `FrontEnd/playwright/artifacts/relatorio-cotacoes-31-performance.json`
- Capturas responsivas: `FrontEnd/playwright/artifacts/relatorio-cotacoes-31-390.png`, `relatorio-cotacoes-31-1440.png`
