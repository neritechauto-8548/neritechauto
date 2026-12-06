# Grupo 37 — Peças: validação DEV

**Resultado: PARCIAL — 11 APROVADOS, 1 REPROVADO, 3 BLOQUEADOS, 0 PENDENTES.** O cabeçalho/metadados do PDF estão reprovados; fidelidade visual, seleção multiempresa e filtro de subgrupo permanecem bloqueados. A tela não está integralmente homologada.

## Ambiente e escopo

- Branch: `neritech/master`; PostgreSQL de desenvolvimento `127.0.0.1:5434/nerisys`, PostgreSQL 16.16; 31 migrations Flyway aplicadas até V386. Nenhuma migration foi executada nesta homologação.
- Backend Spring Boot e Angular SaaS responderam aos health checks. O runner validou banco, tabelas, versão Flyway e destino DEV antes de gravar a fixture. HML/PRD não foram usados.
- A fixture `QA37_` foi criada e removida em cada ciclo. O cleanup final confirmou `0|0|0` para produtos, estoques e registros fiscais QA.
- Referências cadastradas no inventário apontam a caminhos Windows fora do workspace. Há capturas DEV, mas não comparação visual direta com as duas imagens originais.

## Implementações e correções

- Consulta tenant-scoped sobre `produtos`, `estoques` e `produtos_fiscais`; filtros de descrição, fabricante, localização, saldo zerado e ordenação; detalhamento opcional de aplicação, custo real e CFOP.
- Normalização do fabricante com `trim`, correção do `LIKE` SQL cujo `%` era interpretado por `String.formatted()`, e omissão de parâmetros indefinidos enviados pelo Angular.
- CSV com BOM, escaping e neutralização de `=`, `+`, `-` e `@`. Os detalhes condicionais incluem código de fabricante e status ativo.
- Interface corrigida para não criar marcos `main`, `banner` ou `contentinfo` duplicados; campos editáveis agora definem fundo e texto com contraste suficiente.
- JRXML corrigido para declarar `ativo`, apresentar colunas opcionais sem sobreposição e colocar `pageFooter` na ordem válida antes de `noData`. O título, a empresa e o total continuam ausentes no PDF gerado.

## Evidências de execução

- `mvn -DskipTests package` passou usando JDK 21 após o carregamento do ambiente DEV.
- Playwright API: setup de autenticação real e cenário de filtros/detalhes/tenant/permissões passaram. Empresa A não recebeu dados QA da empresa B; consulta B retornou apenas seu registro; anônimo e ator sem permissão receberam 403; ordenação, subgrupo e tenant externos inválidos foram recusados.
- Playwright UI: todos os assertions funcionais de consulta, colunas, CSV, conteúdo dos PDFs preenchido/resumido/vazio, Axe, região focalizável, oito larguras, erro 500, reset e ausência de erros de página passaram. O spec ficou reprovado por uma soft assertion: `Peças - detalhado` não aparece no PDF. A extração confirma que empresa e contagem também não são impressas.
- CSV real contém BOM e neutraliza os quatro prefixos de fórmula. Os PDFs preenchido, resumido e vazio têm assinatura válida; a extração do PDF detalhado contém descrição, fabricante, código fabricante, saldo, custos, preço, CFOP e aplicação. O PDF vazio contém `Nenhuma peça encontrada.`.
- Axe passou nos estados com linhas e vazio após a correção de contraste. Playwright verificou `scrollWidth <= clientWidth` em 320, 375, 390, 768, 1024, 1280, 1440 e 1920 px.
- Playwright de desempenho passou com 1.000 linhas: API 484 ms (limite 2.000 ms); renderização 585 ms (limite 5.000 ms). Resultado reproduzível em `FrontEnd/playwright/artifacts/relatorio-pecas-37-performance.json`.
- Capturas, CSV, PDFs e traces de falha ficam em `FrontEnd/playwright/artifacts/` e `FrontEnd/test-results/`; esses arquivos locais não contêm evidência de fidelidade às imagens originais.

## Matriz de controles

| Status | Controles |
| --- | --- |
| APROVADO (11) | `REL-37-TENANT`, `REL-37-FILTROS`, `REL-37-VALIDACAO`, `REL-37-DETALHES`, `REL-37-UI-ESTADOS`, `REL-37-ACESSIBILIDADE`, `REL-37-RESPONSIVIDADE`, `REL-37-CSV`, `REL-37-PDF-DADOS`, `REL-37-INTEGRIDADE`, `REL-37-PERFORMANCE` |
| REPROVADO (1) | `REL-37-PDF-CABECALHO`: título, empresa e total enviados ao Jasper não aparecem no PDF. A mesma ausência de cabeçalho foi registrada em outros relatórios; não foi repetida uma sequência de tentativas já documentada. |
| BLOQUEADO (3) | `REL-37-MULTIEMPRESA`: falta política de autorização cross-tenant; `REL-37-SUBGRUPOS`: não existe relação persistida entre produto e subgrupo; `REL-37-FIDELIDADE-VISUAL`: imagens originais não estão acessíveis no workspace. |

Aplicabilidade das 42 seções: 36 SIM e 6 NÃO APLICÁVEL, com justificativas em `grupo37-aplicabilidade-42-secoes.csv`.

## Continuidade

Retomar a causa compartilhada da ausência dos metadados Jasper somente com uma hipótese técnica nova. Os bloqueios de multiempresa e subgrupo dependem de regras/modelo de domínio; a comparação visual depende das imagens fonte. Não repetir testes aprovados sem alteração que possa afetá-los.
