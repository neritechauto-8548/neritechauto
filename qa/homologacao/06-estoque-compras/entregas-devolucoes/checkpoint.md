# Homologação — Entregas e devoluções

## Estado atual

- **Conclusão dos controles:** 19/19 controles aplicáveis aprovados; nenhum pendente, reprovado ou bloqueado.
- **Aplicabilidade:** 40 das 42 seções da metodologia aplicáveis; 2 justificadas como não aplicáveis em `aplicabilidade-42-secoes.csv`.
- **Parecer:** homologada para o escopo da tela em DEV. O resultado cobre autenticação/autorização, consulta, pesquisa, catálogo de O.S., entrega/devolução, saldo e ledger PostgreSQL, isolamento por empresa, PDF, teclado, acessibilidade e resoluções de 320/768/1440 px.
- **Branch:** `neritech/master`. Baseline: `ecff31be`. O checkpoint inicial `4a953de4` já estava publicado. Implementação, testes e capturas finais estão no commit `4f96d8d4`; esta revisão final da matriz/checkpoint será registrada no commit de documentação seguinte.

## Escopo

Tela SaaS `/produtos-servicos/entregas-devolucoes`, detalhe `/produtos-servicos/entregas-devolucoes/:id`, API `/api/v1/entregas-materiais`. Abrange listagem, busca, permissões, dados de empresa/colaboradores, seleção por O.S., entrega avulsa de insumos, devolução parcial/total, estoque, ledger, relatório PDF, responsividade e acessibilidade diretamente relacionados à tela.

O ciclo completo de O.S., compras, fiscal, financeiro, Portal, Backoffice e outros módulos segue fora de escopo, exceto pelas referências necessárias a uma movimentação. A tela não possui edição/exclusão histórica. A aplicabilidade de todas as 42 seções está documentada individualmente no CSV.

## Ambiente DEV e preservação

- PostgreSQL DEV: `127.0.0.1:5434/nerisys`, PostgreSQL 16.16, schema `public`; autenticação de banco validada, `SELECT 1` e 30 migrations Flyway até V385, sem pendências.
- API Spring Boot em :8080 e Angular em :4200 passaram os health checks e a rota de login respondeu HTTP 200. Playwright autenticou por formulário real com usuário QA DEV.
- Os testes de integração de backend usaram PostgreSQL efêmero Testcontainers. Os fluxos visuais sintéticos foram rotulados nos testes; nenhum fluxo válido de movimentação foi gravado no DEV. Nenhuma configuração HML/PRD, credencial ou sessão foi alterada/versionada.
- O script `start.sh` reconheceu a API mas recusou adotar o Angular saudável porque o processo existente aparece como `ng serve --configuration=development --host 0.0.0.0 --port 4200`, sem o marcador interno `@angular/cli/bin/ng.js`. O processo foi preservado; sua linha de comando, rota HTTP e health foram conferidos manualmente. Esse detalhe do marcador não bloqueou a homologação nem exigiu reconfigurar o ambiente.
- Alterações anteriores fora do escopo permanecem intactas e não foram incluídas: `next-env.d.ts` de Backoffice/Portal/Landing, `Backoffice/tsconfig.tsbuildinfo` e imagens de Compras.

## Implementações e causas corrigidas

1. Criação de cabeçalho usava `GeneratedKeyHolder.getKey()` com `RETURNING *`, que não fornece chave única; inserção agora usa `RETURNING id`.
2. Entregas concorrentes da mesma linha da O.S. podiam ultrapassar a quantidade líquida; o saldo de estoque é bloqueado antes da verificação, serializando a regra.
3. A API não limitava entrega avulsa ao tipo INSUMO; peças agora são rejeitadas e produtos inativos/estrangeiros não são aceitos.
4. Precisão extra, quantidades acima do tipo numérico, data futura/malformada e nomes de responsáveis acima do limite passam por validação antes da persistência.
5. O catálogo agora informa quantidade já entregue e pendente líquida de devoluções; a interface transfere esses campos ao item e limita a entrega ao menor valor entre estoque e saldo da O.S.
6. Consultas de O.S./catálogo não vinculavam veículo à empresa da ordem em todos os joins; referências divergentes agora não vazam placa entre tenants.
7. Relatório Jasper ocultava nome da empresa e título; a definição/layout dos campos foi corrigida e o conteúdo do PDF validado para entrega e devolução.
8. O drawer tinha conteúdo flexível com largura intrínseca maior que a viewport, ocultando o botão de ação em 320 px. O contêiner agora encolhe, a tabela larga rola internamente e o botão fica dentro do viewport.
9. Contraste, nomes acessíveis, foco, semântica de ações, colspans e encaminhamento de erros foram corrigidos no fluxo da tela.

## Testes e resultados finais

- Integração Spring `EntregaMateriaisTenantIntegrationTest`: 6/6 aprovados no ciclo completo. Depois de adicionar busca parcial e asserções dos PDFs dos dois tipos, o cenário principal foi retestado e passou 1/1. Cobriu persistência/ledger, saldo insuficiente, concorrência, rollback, permissões, tenant, produto estrangeiro/inativo, devoluções parciais/totais e PDF.
- Playwright final da tela: **7 aprovados, 0 falhas, 0 ignorados, 0 instáveis**, em 37,34 s, incluindo autenticação real. Cobre lista, busca real, filtros de tipo/pesquisa de devolução, visualização/download PDF, seleção O.S./quantidade, teclado, axe WCAG e limites do drawer.
- Build de produção Angular: sucesso em 66,92 s. Avisos existentes de `baseline-browser-mapping`, imports Sass de relatórios fora do escopo e limites de estilos excedidos em profile/clientes; sem erro de build.
- Empacotamento Spring `mvn -o -DskipTests package`: sucesso em 4,93 s.
- Health DEV final antes da regressão: PostgreSQL, API e Angular disponíveis; Flyway V385 sem migrations pendentes.

## Evidências

- Matriz independente: `matriz-entregas-devolucoes.csv` (status por controle).
- Registro de comandos, durações, limitações e fixtures: `evidencias/execucao-final.md`.
- Capturas da lista sob sessão QA DEV: `evidencias/lista-320.png` e `evidencias/lista-1440.png`; capturas do drawer sintético: `evidencias/drawer-catalogo-320.png` e `evidencias/drawer-catalogo-1440.png`.
- Resultados Playwright e Surefire detalhados permanecem nos diretórios locais de saída/ignorados; resumos sanitizados e capturas visuais essenciais estão versionados. Não foram incluídos traces, vídeos, arquivos de sessão ou dados de credencial.

## Retomada

A homologação está concluída neste escopo. Para repetir, validar primeiro o health DEV, depois executar a suíte Playwright focada e a integração `EntregaMateriaisTenantIntegrationTest`; preservar serviços saudáveis e as evidências quando os arquivos de código correspondentes não mudarem.
