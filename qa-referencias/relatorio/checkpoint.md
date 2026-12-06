# Checkpoint — Relatórios / Grupo 01 — Curva ABC

**Status:** VALIDADO. Nenhum commit foi feito.

## Referências processadas

- `01 - Curva ABC.png` (REF-001): escopo, período, empresa e data de referência.
- `01.1 - Curva ABC.png` (REF-002): fonte, critério, situações e tipos de ordem.
- `01.2 - Curva ABC.png` (REF-003): tipos de itens e ações inferiores.
- `01 - Curva ABC.pdf` (REF-004): cabeçalho, metadados e tabela do relatório.

## Implementação e evidências

- Frontend Angular: formulário de filtros, tenant da sessão, resultado, exportação CSV, modal PDF e janela de relatórios em overlay global com foco, backdrop, tecla Escape e expansão/restauração.
- Backend Spring: endpoints tenant-scoped para consulta e PDF; agrupamento/classificação ABC; JasperReports A4; datas/fontes/situações/tipos e itens validados.
- Arquivos: `FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/`; `FrontEnd/src/app/routes/relatorios/relatorios.service.ts`; `FrontEnd/tests/relatorio-curva-abc.spec.ts`; `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioCurvaAbcController.java`; `backend/src/main/java/com/neritech/saas/relatorios/service/JasperRelatorioService.java`; `backend/src/main/resources/reports/curva_abc.jrxml`; `backend/src/test/java/com/neritech/saas/relatorios/CurvaAbcJasperTemplateTest.java`; `FrontEnd/src/styles.scss`.
- PostgreSQL local efetivo: `localhost:5434/nerisys`, schema `public`; autenticação Playwright identificou usuário 14, empresa 12. Perfil local `prod` validado. Flyway validou 349 migrations; schema 369 atualizado, sem migration pendente. V369 adiciona `CORTESIA` e `PERDA_TOTAL` à constraint existente sem alterar dados.
- Dados sintéticos `TESTE_MVP_` no tenant 12 produziram uma linha de relatório (quantidade 3, valor 579, classe A), CSV e PDF HTTP 200. IDs de teste 39 (cliente), 24 (OS), 25 (item) foram excluídos em transação; as três verificações finais retornaram zero.
- Testes: `npx playwright test --config=playwright.config.ts --project=chromium tests/relatorio-curva-abc.spec.ts --reporter=line --workers=1` passou (1/1) autenticado; consultas/filtros 200, CSV validado, PDF `application/pdf`, modal visível e PDF nativo renderizado em Chromium headed; expansão/restauração testadas. Filtragem por `CORTESIA` e `PERDA_TOTAL` retornou separadamente as quantidades/valores esperados do PostgreSQL; fixtures removidas e conferidas sem resíduos. `mvn -Dtest=CurvaAbcJasperTemplateTest test` passou (1/1). `npx ng build --configuration development` concluiu.
- Comparações: telas REF-001/002/003 aprovadas estruturalmente, incluindo overlay arredondado e posições. PDF REF-004 aberto/renderizado e comparado; cabeçalho Jasper alinhado. Prévia embutida confirmada em Playwright headed (`curva-abc-01-preview.png`). Estado sem dados validado visualmente: totais `0`/`0,00` (sem `null`); correção em acumuladores Jasper. PDFs de fixture em `%TEMP%/neritech-curva-abc-jrxml-test.pdf` e `%TEMP%/neritech-curva-abc-jrxml-empty-test.pdf`, renders em PNG homônimos.

**Tipos próprios concluídos:** `TipoOS` Java e Angular, labels/lista de seleção da O.S., filtros Curva ABC e seletores do dashboard agora aceitam `CORTESIA` e `PERDA_TOTAL`; migrations e fluxos genéricos mantêm os dois como tipos próprios, sem equivalência artificial.

## Checkpoint — Grupo 02 — Faturamento

**Status:** VALIDADO. Nenhum commit foi feito.

- Referências processadas: `02 - Faturamento.png` e `02 - Faturamento.pdf`.
- Frontend: período, empresa da sessão protegida, quatro tipos de relatório, tabela de resultado, CSV, PDF e pré-visualização integrada; registrados locale `pt-BR` e espaço de rolagem para os tipos sob a barra de ações.
- Backend: consultas tenant-scoped para faturamento real/fiscal, passagens/tickets, peças/serviços, pagamentos/recebimentos; Jasper com modelo próprio Real x Fiscal alinhado à referência e modelo tabular para os outros comparativos.
- PostgreSQL local confirmado pelo Spring `prod`: `localhost:5434/nerisys`, `public`, schema 368; 348 migrations Flyway validadas e nenhuma pendente. Sessão autenticada: usuário 14, empresa 12.
- Teste integrado Playwright headed, login real usando credenciais do Prompt Mestre V4 carregadas apenas em ambiente temporário: quatro consultas HTTP 200 com valores sintéticos verificados (real 1.000, fiscal 900, passagem 1, ticket 1.000, peças 600, serviços 400, pagamentos 125, recebimentos 700), exportação CSV, download PDF, prévias e sem erros de página; resultado 1/1 aprovado. Evidências: `FrontEnd/tests/relatorio-faturamento.spec.ts`, `FrontEnd/playwright/artifacts/faturamento-02-top.png`, `faturamento-02-real-fiscal-preview.png`, `faturamento-02-preview.png`.
- `npx ng build --configuration development` aprovado. `mvn -Dtest=FaturamentoJasperTemplateTest,CurvaAbcJasperTemplateTest test` aprovado (2/2). O Jasper Real x Fiscal foi renderizado e comparado ao PDF REF-02; cabeçalho, período, tabela de duas linhas, coluna mensal/total, nota de origem e paginação conferidos. Render: `%TEMP%/neritech-faturamento-real-fiscal-api-render-1.png`.
- Dados sintéticos foram excluídos após a validação: ordem 26 (com itens dependentes), NFe 2, conta a pagar 6 e pagamento 21; seis verificações de resíduo `TESTE_MVP_FAT` retornaram zero.
- Comparação da tela REF-02 aprovada estruturalmente; filtros, quatro opções e barra de ações correspondem. O escopo da empresa permanece bloqueado na empresa autenticada por isolamento multiempresa.

**Sequência retomada:** Grupos 01, 02, 03 e 04 estão validados. O próximo grupo pendente é o Grupo 05 — Gestão do Pátio.

## Checkpoint — Grupo 03 — Custo

**Status:** VALIDADO. Nenhum commit foi feito.

- Referências 03 - Custo.png, 03.1 - Custo.png, 03.2 - Custo.png, 03 - custo fixo.pdf e 03 - custo x venda.pdf abertas, comparadas às telas autenticadas e aos PDFs Jasper renderizados.
- Frontend Angular integrado à rota/navegação: custo x venda de peças, custo fixo, custo variável, custo geral, datas de emissão/vencimento/pagamento, situações em aberto/liquidado, filtro de tipos de O.S., tabela, CSV e pré-visualização PDF em overlay com iframe.
- Backend GET /v1/relatorios/custo e /pdf, com tenant obrigatório, permissões, validação de período/modelo/tipos/situação. Custos fixos/variáveis filtram fin_plano_contas.tipo_despesa (FIXA/VARIAVEL) conforme a definição do usuário. Situações abertas/liquidadas filtram títulos sem incluir cancelados. Custo x venda usa itens de produtos aplicados e valores de custo/venda existentes; CORTESIA/PERDA_TOTAL permanecem tipos próprios.
- Persistência verificada no PostgreSQL localhost:5434/nerisys, schema public, Spring prod; Flyway 349/349 migrations sem falhas, versão V369 instalada no installed_rank 348 (success=true). Playwright autenticado identificou usuário 14, empresa 12. Este grupo não exigiu nova migration.
- Dados sintéticos TESTE_MVP_ no tenant 12: duas classificações de plano (FIXA/VARIAVEL), dois títulos e duas O.S. com itens. O teste validou sete consultas HTTP 200, situações e datas, custo fixo/variável/geral, CORTESIA (quantidade 2, custo 50, venda 100, resultado 50), PERDA_TOTAL (quantidade 3, custo 90, venda 120, resultado 30), CSV e dois PDFs. PDF de despesa e PDF de venda foram abertos no viewer; os dois binários foram renderizados em PNG e comparados às referências. Evidências em FrontEnd/playwright/artifacts/custo-03-*.
- Limpeza confirmada no banco após os testes: planos 0, contas a pagar 0, O.S. 0 e itens de produto 0 com os IDs/descrições TESTE_MVP_CUSTO_*.
- npx ng build --configuration development aprovado. mvn -Dtest=CustoJasperTemplateTest,CurvaAbcJasperTemplateTest test aprovado (2/2). Playwright autenticado Chromium passou (1/1; sete consultas 200, CSV, PDF e viewer, sem erros de página).
- Comparação visual aprovada estruturalmente: tipos/modelos, filtros, estados, tabela e ações das três telas correspondem; o PDF fixo mostra período, data/situação, código/descrição/valor, subtotais e total; o PDF custo x venda mostra mês, peças vendidas, custo e resultado. A empresa permanece vinculada à sessão autenticada para preservar o isolamento multiempresa.

**Etapa histórica:** o Grupo 05 foi concluído no checkpoint mais recente abaixo.
## Checkpoint — Grupo 04 — Auditoria

**Status:** VALIDADO para as duas referências PNG. Nenhum PDF, exportação ou alteração de schema pertence a este grupo.

- Implementado Angular com filtros de período, empresa bloqueada à empresa autenticada, seis regras, controles de data/status travados para O.S. fechada, estado vazio inicial e tabela de resultados. Auditoria habilitada na navegação do relatório.
- Implementado GET `/v1/relatorios/auditoria`, permissão de relatórios, tenant-scoping pelo `TenantContext` e seis verificações sobre títulos a receber, fechamento de O.S., linhas de serviço/comissão e linhas de produto/custo. Campos e vínculo conferidos no domínio (`PagamentoService`, `itens_os_servicos`, `itens_os_produtos`). Sem migration necessária.
- PostgreSQL autorizado verificado: `localhost:5434/nerisys`, schema `public`, Flyway/schema 368 sem pendências; identidade Playwright usuário 14, empresa 12.
- Playwright autenticado headed passou 1/1 após entrada pela navegação Auditoria; as seis regras responderam HTTP 200 e cada uma encontrou fixture sintética esperada, incluindo venda direta. Evidências: `FrontEnd/tests/relatorio-auditoria.spec.ts`, `FrontEnd/playwright/artifacts/auditoria-04-top.png`, `auditoria-04-empty.png`, `auditoria-04-resultado.png`.
- Massa `TESTE_MVP_AUDIT_`: quatro O.S., duas linhas de serviço, três de produto e um título financeiro removidos; consultas posteriores confirmaram zero resíduos em O.S., itens e contas a receber.
- Build Angular `npx ng build --configuration development` passou após ajuste visual. `04 - Auditoria.png` e `04.1 - Auditoria.png` comparadas com capturas do navegador; distribuição dos seis critérios, lock de empresa, campos travados, rodapé e estado vazio conferem. A primeira referência recebeu ajuste de espaçamento para manter a primeira linha dos critérios visível.

**Etapa histórica:** o Grupo 05 foi concluído no checkpoint mais recente abaixo.





## Checkpoint — Grupo 05 — Gestão do Pátio

**Status:** VALIDADO. Nenhum commit foi feito.

- Referências `05 - Gestão Patio.png`, `05.1 - Gestão Patio.png` e `05 - Gestao patio.pdf` abertas. Filtros, ordenação, navegação, rodapé e colunas do PDF conferidos visualmente; PDF Jasper renderizado para PNG e comparado à referência.
- Implementado relatório Angular com datas/períodos, entrada/entrega, empresa da sessão, ordenação e seis multisseletores (clientes, veículos, situações, status, orçamentistas e funcionários), listagem real, CSV e PDF. Categoria de navegação selecionada corresponde à referência; seleção de uma opção fecha o dropdown para permitir interação com os próximos filtros.
- Implementado GET `/v1/relatorios/patio/opcoes`, `/` e `/pdf`; consultas isoladas por `TenantContext`, período de até 12 meses, whitelist de ordenação e filtros parametrizados. Dados vêm das atividades e ordens do pátio com clientes, veículos/modelos, funcionários, status/situações e itens de serviço/produto. Sem migration nova; Spring `prod` validou PostgreSQL `localhost:5434/nerisys`, schema `public`, Flyway 349/349 e versão 369 atualizada.
- PDF Jasper paisagem mantém colunas e metadados de referência, incluindo data/hora de emissão e duração `HH:mm:ss`. O iframe nativo ficou preto tanto no Chromium Playwright quanto no Chrome headed; a prévia foi substituída por uma representação HTML local da primeira página com os mesmos dados/colunas e link para baixar o PDF original. O binário Jasper continua validado independentemente com Poppler.
- Fixture `TESTE_MVP_P05` no tenant 12 usou cliente/veículo/funcionário existentes sem alterar esses registros; Playwright autenticado confirmou usuário 14, empresa 12, todos os filtros, serviço/peça, duração `01:15:00`, CSV, PDF `%PDF`, modal e prévia. `/opcoes`, consulta e `/pdf` retornaram HTTP 200; 1/1 aprovado, sem erros de página. Evidências em `FrontEnd/tests/relatorio-patio.spec.ts` e `FrontEnd/playwright/artifacts/patio-05-*`.
- Limpeza PostgreSQL confirmada: atividades 0, ordens 0, serviços 0, peças 0 para a fixture. `mvn -Dtest=RelatorioPatioJasperTemplateTest test` passou (1/1, com e sem linhas); `npx ng build --configuration development` passou.
- `matriz-requisitos.csv` REL-05 está VALIDADO; os três artefatos do grupo 05 estão CONCLUIDO/APROVADA no inventário.

## Checkpoint — Grupo 06 — Serviços futuros

**Status:** VALIDADO. Nenhum commit foi feito.

- Referências `06 - Serviços futuros.png` e `06 - Serviços futuros.pdf` abertas e comparadas. A tela agora apresenta seis atalhos rápidos, período personalizado em `dd/mm/aaaa`, os seis próximos meses incluindo o atual, empresa vinculada à sessão, ações do rodapé e estado vazio.
- Implementado Angular standalone na rota `/relatorios/servicos-futuros`, conectado à navegação Agendamentos. O nome da empresa vem do endpoint existente; o escopo permanece vinculado à sessão autenticada.
- Backend GET `/v1/relatorios/servicos-futuros` e `/pdf`, com permissão e tenant pelo `TenantContext`; só inclui status `AGENDADO`/`CONFIRMADO`, período máximo de 12 meses, dados do cliente/veículo e serviços solicitados. Jasper A4 retrato, com mensagem vazia, emissão e período alinhados à referência; tabela permanece legível com linhas.
- PostgreSQL local Spring `prod`: `localhost:5434/nerisys`, schema `public`, Flyway validado sem pendências; não foi necessária migration. Playwright autenticado identificou usuário 14, empresa 12. Fixture `TESTE_MVP_SF01` retornou uma linha persistida para abril/2027; março/2027 ficou vazio. Remoção por `empresa_id=12` confirmada, contagem residual zero.
- Playwright Chromium 1/1 passou no viewport 1600×860: seis atalhos (datas inicial/final conferidas), filtros de mês abril e março, cinco respostas de relatório HTTP 200, PDF com dados e sem dados (`%PDF`/`application/pdf`), prévias e sem erros de página. Evidências: `FrontEnd/tests/relatorio-servicos-futuros.spec.ts` e `FrontEnd/playwright/artifacts/futuros-06-*`.
- Maven `-Dtest=ServicosFuturosJasperTemplateTest` passou (1/1); Angular `npx ng build --configuration development` passou. Ambos os PDFs API foram renderizados com Poppler a PNG; o estado vazio foi comparado diretamente com a referência e aprovado. Render: `%TEMP%/neritech-relatorio-futuros-empty-api-final-06.png`; PDF com dados: `%TEMP%/neritech-relatorio-futuros-data-api-final-06.png`.
- A prévia do navegador é HTML local com os mesmos dados/cabeçalho do Jasper; o PDF original é o arquivo baixado. Não foi tratada resposta HTTP como evidência única: a fixture foi lida da tabela real e o PDF vazio foi renderizado visualmente.
- `matriz-requisitos.csv` REL-06 está VALIDADO; os dois artefatos do inventário 06 estão CONCLUIDO/APROVADA.

## Checkpoint — Grupo 07 — Próximas revisões (em andamento)

**Status:** PARCIAL — não validado.

- Referências `07 - Proxima revisões.png` e `07.1 - Proxima revisões.png` já foram abertas no turno anterior. Identificados período/atalhos, cliente, placa, montadora, modelo, tipo Peça/Serviço, exibição de contatos e ações Visualizar/Baixar PDF.
- Inspeção do domínio: `veiculos.proxima_revisao_data` e `veiculos.proxima_revisao_km` armazenam vencimentos no nível do veículo; `produto.quilometragem_manutencao` e `servicos.km_manutencao/vida_util_dias` são intervalos de manutenção em cadastros de itens; há ligação de itens aplicados à O.S., mas não foi encontrada regra no código que derive a próxima peça/serviço de cada veículo. `OportunidadeCrmService` confirma o uso dos campos do veículo para CRM (data nos próximos 30 dias ou km atingido), sem associação a item.
- Implementada tela Angular e rota `/relatorios/proximas-revisoes`, com filtros visuais, exibição de contatos, estados e ações. `RelatoriosService` chama os endpoints definidos. Backend independente da regra: `GET /v1/relatorios/proximas-revisoes/opcoes` consulta clientes, marcas, modelos e empresa autenticada, sempre filtrando `empresa_id` por `TenantContext`; nenhum dado é gravado.
- Regra pendente: confirmar se o relatório lista revisões do veículo com vencimento persistido (e como filtrar “Peça/Serviço”), ou se deve derivar linhas por intervalos de produtos/serviços a partir da última O.S. Sem essa definição, não criar cálculo/atribuição inventados.
- Nesta sessão, Spring `prod` conectou a `localhost:5434/nerisys`, schema `public`; Flyway validou 349 migrations, schema na V369, sem migration pendente. Playwright autenticado usou o login protegido do Prompt V4, conferiu a empresa da sessão com a empresa retornada em `/opcoes`, recebeu listas do PostgreSQL, exibiu todos os filtros e não teve erros de página (1/1). Teste Maven de escopo tenant passou (1/1). Nenhuma gravação/fixture foi necessária.
- Capturas `revisoes-07-filtros.png` e `revisoes-07-filtros-inferiores.png` foram comparadas visualmente a 07/07.1: estrutura de escopo, filtros, rádio, contatos e ações presentes; screenshots registados no inventário. A captura usa a empresa real da sessão (`NERITECH AUTO`), diferente do rótulo de exemplo `Comercial Ultracar` da referência. Não houve comparação de PDF, pois a geração está bloqueada pela regra de linhas.
- `matriz-requisitos.csv` e inventário registram análise/comparação parcial; REL-07 permanece `BLOQUEADO`. Requisito pendente: definir se as linhas se baseiam em vencimento de veículo ou intervalos de itens e qual a semântica do rádio Peça/Serviço; não há regra existente segura para inferir associação.

**Próximo passo exato:** aguardar a definição de negócio do Grupo 07 e avançar enquanto isso ao Grupo 08 — Ordens de serviço; não marcar o Grupo 07 VALIDADO.

## Correção transversal — destino do menu Relatórios

- A auditoria recebida apontou que o menu lateral abria `/relatorios/relatorio-vendas`, a tela legada. Corrigido o destino para `/relatorios/curva-abc`, hub do novo módulo; incluído `/cliente/solicitacoes` na lista de rotas reconhecidas e atualizada a expectativa de ordem/habilitação do teste existente para refletir o menu atual.
- Verificação: `npx ng test --watch=false --browsers=ChromeHeadless --include=src/app/theme/sidemenu/preview-menu.spec.ts` passou (2/2).
- Isso corrige o ponto de entrada global e não altera o estado do Grupo 07, que permanece parcial até a regra de revisão ser definida.

## Checkpoint — Grupo 08 — Ordens de serviço

**Status:** PARCIAL — não validado. Nenhum commit foi feito.

- As referências 08/08.1/08.2/08.3 foram abertas; a referência `08 - orderm Serviços.pdf` foi renderizada em duas páginas. A tela contém atalhos e período, empresa, cinco datas de referência, sete modelos, situações, tipos de O.S., ordenação, detalhamento, identificação pública, filtros avançados e ações Visualizar/CSV/PDF.
- Integrada rota/menu Angular com `RelatorioOrdensServicoController`: GET `/v1/relatorios/ordens-servico/opcoes`, GET da consulta e GET `/pdf`, todos com tenant da sessão. Há filtros de período, quatro datas semanticamente existentes, situação, tipos (incluindo CORTESIA/PERDA_TOTAL), seguradora, orçamentista, marca/modelo, cliente, veículo, status e CPF/CNPJ; apenas `TOTAL_OS` está implementado. PDF Jasper usa `relatorio_ordens_servico.jrxml`.
- Corrigidos erros encontrados: elemento de quebra de página Jasper, campo `seguradora` ausente no template, e coluna SQL de departamento corrigida para `departamentos_contabio.descricao` após falha real de integração.
- Spring `prod` confirmou `localhost:5434/nerisys`, PostgreSQL 15.4, schema `public`, 349 migrations validadas, versão 369 atualizada; não foi necessária migration nem houve gravação. Playwright autenticado confirmou usuário 14/empresa 12; endpoint de opções confirmou mesma empresa, consulta e PDF responderam 200. Consulta de 01–31/10/2026 retornou 0 linhas reais; não foram criadas fixtures.
- Testes: Playwright `relatorio-ordens-servico.spec.ts` passou 1/1; Maven `RelatorioOrdensServicoJasperTemplateTest` e `RelatorioProximasRevisoesControllerTest` passaram 2/2; Angular `npx ng build --configuration development` passou.
- Comparação: captura da tela contra referência 08 mostrou estrutura geral semelhante, mas o controle de data mostra formato de localidade distinto da referência. PDF Jasper vazio foi aberto/renderizado (A4, uma página); não corresponde à referência de duas páginas com linhas/totais, então comparação visual do PDF não está aprovada. Evidências em `FrontEnd/playwright/artifacts/ordens-servico-08-results.png`, `ordens-servico-08.pdf` e `%TEMP%/neritech-relatorio-ordens-servico-08-empty.png`.
- Pendências impeditivas: não existe coluna de negócio para data de fechamento distinta; não foi encontrado vínculo de etiquetas com O.S.; seis modelos (Seguradora/Particular, Orçamentistas, Serviços/Peças por veículo, Custo da O.S., Status da peça, O.S. por área) não têm consulta/agrupamento implementados. Não inferir equivalências. Validar visualmente PDF com dados assim que houver registros de teste compatíveis e corrigir formato de datas.

## Próximo passo — Grupo 09 — Movimento diário

- Referências `09 - Movimento diário.png`, `09.1 - Movimento diárioo.png`, `09.2 - Movimento diário.png` e PDF foram localizadas; as três capturas já foram abertas. A tela inclui período, quatro datas de referência (Entrada, Autorização, Fechamento, Saída), situações, agrupamento por data/orçamentista-cliente-veículo, peças/serviços/terceiros/venda direta, sintético/margem e filtros avançados de NCM, grupos, orçamentistas e clientes.
- Próxima ação: renderizar e analisar o PDF do Grupo 09, localizar domínio/consultas existentes de movimentações, confirmar semântica das datas/itens e implementar somente os mapeamentos sustentados pelo schema e regras existentes.

## Continuação — Grupo 09 — Movimento diário (análise de referências)

**Status:** EM_ANDAMENTO. Nenhuma implementação do Grupo 09 foi feita ainda.

- As três imagens e o PDF de três páginas foram abertos/renderizados. O PDF mostra agrupamento diário com linhas de itens de O.S./venda, colunas código/descrição/NCM/subgrupo/área/tipo/quantidade/custo/venda/diferença, subtotais por dia/cliente e total geral. Notas do PDF limitam orçamento à O.S. do tipo ORCAMENTO e identificam os tipos P/PF/T/S/VD.
- O domínio contém `itens_os_produtos`, `itens_os_servicos`, campos de custo/valor final e `mecanico_executor_id`; venda direta existente é representada por `TipoOS.VENDA_PRODUTO`. `data_fim_execucao` aparece como data usada para OS fechada no relatório de auditoria, mas ainda não foi confirmado que equivale à data “Fechamento” dessa referência; também falta confirmar a semântica exata de “Saída” e “Peças fornecidas”. Não implementar esses mapeamentos por suposição.
- `matriz-requisitos.csv` REL-09 e linhas 09 do inventário registram análise concluída e comparação pendente. Nenhum endpoint, PDF Jasper ou CRUD/fixture foi implementado; nenhuma gravação foi feita.

**Próximo passo exato:** inspecionar tabelas/colunas e consultas existentes para produtos, grupos/subgrupos, NCM, serviços terceirizados, venda direta e eventos de saída; resolver mapeamentos apoiados pelo domínio, então implementar tela, GET opções/consulta/CSV/Jasper PDF tenant-scoped e Playwright autenticado com dados TESTE_MVP quando necessário.


## Continuação — Grupo 09 — opções de filtros

**Status:** EM_ANDAMENTO. Implementado `GET /v1/relatorios/movimento-diario/opcoes` em `RelatorioMovimentoDiarioController.java`, com permissão de relatórios e filtro por empresa do `TenantContext`; retorna NCMs, clientes e funcionários. Backend compilado com `mvn -q -DskipTests compile` (aprovado). Endpoint ainda não foi exercitado com sessão real e PostgreSQL; nenhuma gravação, migration ou commit.

Investigação: `itens_os_produtos` não apresenta indicador explícito de peça fornecida pelo cliente; permissões genéricas citam a função, mas não comprovam o vínculo. Data de saída, classificação de terceiros e exclusão de estornos permanecem por confirmar. Próximo passo: validar endpoint autenticado no PostgreSQL autorizado; confirmar vínculo de peças fornecidas e regras de saída/estorno; implementar consulta e tela independentes das regras pendentes, seguida de Jasper e testes com dados sintéticos.


## Continuação — Grupo 09 — 14/11/2026

**Status:** EM_ANDAMENTO. Login e perfil responderam HTTP 200, com empresa 12 no backend anterior; a chamada autenticada a /v1/relatorios/movimento-diario/opcoes retornou 404 porque o processo era anterior ao controlador. Processo anterior interrompido para reiniciar; Spring iniciado com configuração local protegida, ainda sem confirmação de inicialização ou datasource nesta etapa. Não houve dados sintéticos ou migration.

Criado teste unitário backend/src/test/java/com/neritech/saas/relatorios/RelatorioMovimentoDiarioControllerTest.java para verificar escopo de empresa nas consultas de opções. Maven ainda não produziu relatório Surefire, sem aprovação comprovada. Angular indisponível em 4200; não houve Playwright, PDF ou comparação visual nesta execução. Grupo 09 não validado; Grupo 10 não iniciado.

**Próxima ação exata:** verificar backend/grupo09-spring.log, confirmar datasource localhost:5434/nerisys e Flyway/public, aguardar serviço 8080, autenticar novamente e chamar /opcoes verificando empresa 12; verificar Surefire e prosseguir com consulta, tela e Jasper conforme regras comprovadas.

**Atualização:** reinício Spring confirmou PostgreSQL jdbc:postgresql://localhost:5434/nerisys, versão 15.4, schema public versão 369, 349 migrations validadas e nenhuma pendente. Inicialização ainda não informou Started SaasApplication; teste autenticado do controlador e resultado Surefire continuam pendentes.


## Grupo 09 — verificação efetiva e consulta inicial

Teste RelatorioMovimentoDiarioControllerTest comprovado por Surefire: 1 teste, 0 falhas, 0 erros. Login real HTTP 200 e GET /v1/relatorios/movimento-diario/opcoes HTTP 200; envelope data retorna empresa 12, 8 clientes, 2 funcionários e 0 NCMs. Backend operacional confirmado.

Implementado GET /v1/relatorios/movimento-diario com período máximo de 12 meses, referência ENTRADA/AUTORIZACAO, SQL parametrizado por tenant, produtos de ORCAMENTO/VENDA_PRODUTO e serviços de ORCAMENTO; exclui status cancelado. Retorna linhas e total de venda. Custos de serviço permanecem nulos por ausência de fonte comprovada; produtos não são classificados como peça fornecida por suposição. Consulta ainda não foi carregada e exercitada no Spring em execução. Não foi comprovada regra de estornos/devoluções, saída, terceiros ou peças fornecidas.

Status PARCIAL: tela, Jasper, filtros adicionais, integração da consulta com dados, Playwright e comparação visual permanecem necessários. Nenhum grupo novo validado ou commit criado. Próxima retomada: carregar controlador atualizado, testar query real/SQL e regras de devoluções; implementar Angular e Jasper; inserir fixture TESTE_MVP somente depois de confirmar banco/schema/empresa.


## Objetivo contínuo ativo — Grupo 09, tela inicial

Criado RelatorioMovimentoDiario Angular standalone com consulta real, datas, referência ENTRADA/AUTORIZACAO, resultados, totalVenda e estados carregando/vazio/erro. Rota /relatorios/movimento-diario integrada ao item do hub. Implementação parcial sem fidelidade visual aprovada e sem Jasper. Build iniciado, verificar FrontEnd/grupo09-build.log. Objetivo global permanece ativo; nenhum grupo foi marcado concluído. Próximo ciclo: conferir build, corrigir falhas, reiniciar Spring para carregar consulta atual, validar SQL autenticado com fixture local após confirmar banco/schema/tenant; completar filtros, Jasper, E2E e comparação.


## Ciclo Grupo 09 — filtros e Jasper inicial

Adicionados filtros parametrizados situacoes, clienteIds e ncms ao GET de movimento e ao Angular. Situações aceitas: ABERTOS/AUTORIZADOS/FECHADOS/CANCELADOS; selecionar CANCELADOS consulta esses status em vez de excluir incondicionalmente. NCM filtra produtos via produtos.id/produto_id e empresa; serviços são excluídos quando NCM está selecionado. Compilação backend e teste de isolamento comprovados em backend/grupo09-ciclo-teste.log (BUILD SUCCESS, 1/1).

Implementados GET /v1/relatorios/movimento-diario/pdf e template movimento_diario.jrxml (inicial, ainda não comparado); usa mesma consulta, empresa da sessão, período, linhas e totalVenda. Botão Baixar PDF integrado à API com filtros atuais. Criado MovimentoDiarioJasperTemplateTest com linha e custo nulo; execução Maven iniciada com log backend/grupo09-jasper-teste.log, sem resultado confirmado ainda. Build Angular na sessão exec 91239 estava vivo na última consulta; acompanhar esse handle antes de reiniciar.

Grupo permanece PARCIAL. Ainda falta carregar endpoints novos no Spring, testar SQL e fixture PostgreSQL, completar filtros/agrupamentos/CSV/preview/layout, esclarecer classificação PF/T e datas, comparar Jasper página a página e rodar Playwright. Próximo ciclo: conferir resultados Jasper/Angular, corrigir falhas, reiniciar apenas o processo Spring identificado e testar consulta autenticada. Nenhum commit.


## Ciclo Grupo 09 — shell e Jasper compilado

Movimento Diário integrado ao overlay global do hub Relatórios (rota usa RelatorioCurvaAbc, componente filho na mesma navegação); cards passaram a reutilizar o padrão SCSS de Ordens de serviço. Layout continua parcial, sem aprovação visual.

Surefire confirma MovimentoDiarioJasperTemplateTest 1/1 (PDF com registro e custo nulo) e RelatorioMovimentoDiarioControllerTest 1/1, sem falhas/erros. Evidências em backend/target/surefire-reports. Ainda não houve consulta runtime atualizada, fixture de persistência, Playwright, render/comparação do PDF ou validação visual da tela. Build Angular sessão 91239 continua em execução na última consulta; não reiniciar sem verificar estado terminal.

Próxima etapa: acompanhar sessão 91239 até conclusão, corrigir eventuais erros; identificar PID do Spring local e reiniciar para carregar GET /movimento-diario e /pdf; validar SQL autenticado com dados sintéticos tenant 12, confirmar valores e PDF. Manter grupo PARCIAL e objetivo ativo.


## Ciclo Grupo 09 — schema e fixture revisável

Consulta psql real confirmou current_database=nerisys, current_schema=public, porta 5434 e Flyway 369 success=true. Usuário 14 empresa 12 confirmado em usuarios. Conferidas colunas obrigatórias de ordens_servico/itens_os_produtos/itens_os_servicos. Preparados fixtures/grupo09-criar.sql e grupo09-limpar.sql, ainda NÃO executados: ordem TESTE_MVP_MD09_20261114 com produto 2x25/custo unitário10 e serviço125.50; venda esperada175.50. Guardas de banco e usuário, limpeza restrita a tenant12/identificador exclusivo.

Reinício Spring via processo 20724 terminou com exit0, sem listener/log; confirmado estado terminal, iniciado executor alternativo na sessão exec32095 com configuração protegida local. Acompanhar esse handle; build Angular sessão91239 continua vivo na última consulta. Nenhuma fixture gravada ainda, nenhuma comparação nova aprovada. Próxima ação: aguardar Spring32095, autenticar, executar fixture com psql, validar consulta/PDF e limpar em finally; conferir build91239 antes de nova compilação.


## Ciclo Grupo 09 — runtime e tentativa Playwright

Spring sessão32095 operacional: PID23856, Tomcat8080 iniciado, PostgreSQL localhost5434/nerisys, public369 e349 migrations confirmados. Processos duplicados identificados; encerrados antigo ng serve13096, build17708 e Spring24496. Sessão91239 terminou exit1 após encerramento da cópia duplicada; build restante em FrontEnd/grupo09-build.log registrou Application bundle generation complete e output dist/ng-matero. Não tratar esse build como validação de todas as edições posteriores.

Servido bundle por servidor temporário Node com proxy /api; Playwright Chromium instalado abriu login real. Primeiro timeout ocorreu durante startup. Após API pronta, login pela origem127.0.0.1:4200 respondeu403. Tentativa pela origemlocalhost:4200 causou timeout do node_repl e reset do kernel. Sem bypass e sem aprovação E2E; estado do servidor temporário/browser precisa ser conferido após reset. Nenhuma fixture executada. Próximo ciclo: executar servidor estático fora do kernel persistente, servir localhost4200, usar teste Playwright do projeto com env protegida; confirmar login/empresa12, aplicar fixture controlada e validar consulta/PDF/limpeza em finally. Objetivo ativo, grupo parcial.


## Ciclo Grupo 09 — integração PostgreSQL e PDF com registros comprovados

Login HTTP200, perfil empresa12 e psql nerisys/public/5434 confirmados antes da gravação. Fixture inicial excedeu limite varchar20 de numero_os; transação revertida e zero resíduos. Corrigidos scripts para TESTE_MVP_MD09_1114. Fixture efetivamente persistida: produto quantidade2/venda50/custo20 e serviço quantidade1/venda125.50/custo desconhecido(null). GET autenticado Movimento Diário respondeu200 com duas linhas corretas e total fixture175.50. GET /pdf respondeu200, 3680bytes e assinatura %PDF; arquivo FrontEnd/playwright/artifacts/movimento-diario-09-api.pdf.

Limpeza em finally removeu1 produto,1 serviço e1 ordem; contagem residual0. Evidência JSON sem segredos em movimento-diario-09-api-evidencias.json. PDF renderizado com Poppler e imagem aberta em movimento-diario-09-api-render.png: valores legíveis, mas faltam colunas/subtotais/agrupamentos comparados à referência; não aprovado visualmente. Nenhuma migration nova. Próximo ciclo: completar estrutura conforme refs09/09.1/09.2 e PDF, agrupamentos e filtros comprovados; executar Playwright fora do kernel com origem localhost, fixture e limpeza; validar PDF página a página.


## Ciclo Grupo 09 — agrupamento diário e E2E reproduzível

Template Jasper agora agrupa por data com subtotais de quantidade/venda e rótulo Total geral de venda. CSV Angular integrado com data e números brasileiros. Esses ajustes ainda aguardam regressão/runtime/renderização; não assumir aprovados pelo teste anterior.

Criados FrontEnd/tests/relatorio-movimento-diario.spec.ts (login real, menu, tenant12, cliente, fixture2 linhas/175.50 e PDF) e scripts/validar-movimento-diario.cjs (confirma banco/tenant, aplica fixture e limpa em finally). E2E ainda não executado; fornecer credenciais de teste e DATABASE_USERNAME/PASSWORD via ambiente protegido ao runner.

Sessões confirmadas vivas: Angular ng serve localhost4200 exec2330 em Building; Maven regressão Jasper/controlador exec87132 iniciou MovimentoDiarioJasperTemplateTest. Próxima ação: aguardar resultados, corrigir falhas, rodar runner E2E com configuração local protegida e confirmar limpeza, renderizar PDF agrupado e comparar referências. Grupo PARCIAL, objetivo ativo.


## Ciclo Grupo 09 — regressão agrupamento e execução E2E

Maven sessão87132 terminou BUILD SUCCESS: MovimentoDiarioJasperTemplateTest e controlador 2/2 após agrupamento diário. Criado servidor separado FrontEnd/scripts/servir-build-relatorios.cjs com proxy /api, operacional em localhost4200 sessão92480. Executor fixture+Playwright iniciado sessão36871 (1 teste em execução); acompanhar handle e confirmar limpeza antes de nova fixture. Ng serve sessão2330 segue Building e deve ser consultado, sem duplicar.

Implementados atalhos Hoje/Ontem/7/30dias/Este mês/Personalizado e reset com datas locais no Angular; ainda sem regressão frontend. Adicionados codigo/ncm/area à consulta: produtos.codigo_interno/ncm e servicos.codigo/area_id -> departamentos_contabio.descricao, joins tenant-scoped. Campos novos ainda não compilados/runtime nem exibidos no Jasper; exigir regressão antes de aprovação. Não mapear categoria como subgrupo sem regra comprovada. Próxima ação: concluir E2E36871 e limpeza, corrigir falha se houver; compilar colunas novas, incluir no layout de tela/Jasper e comparar referências. Grupo parcial, objetivo ativo.


## Ciclo Grupo 09 — colunas e falha E2E localizada

E2E sessão36871 terminou falho: login real passou; timeout aguardando /movimento-diario/opcoes após clique no menu usando bundle antigo. Limpeza finally comprovada:1 produto,1 serviço,1 ordem removidos e0 resíduos. DOM de falha sanitizado. Teste passa a exigir URL movimento-diario e screenshot de navegação antes da resposta para localizar divergência. Nenhuma aprovação E2E.

Adicionadas colunas código/NCM/área/diferença à tabela Angular e11 colunas ao Jasper. Diferença preserva null quando custo é desconhecido. Template agrupado mantém subtotais diário e venda geral; subgrupo sem regra continua pendente. Backend acrescenta parâmetro emissão; layout de emissão ainda deve ser implementado.

Ng serve2330 completou compilação mas falhou por porta4200 ocupada pelo servidor estático92480. Ambos encerrados com estado terminal confirmado; novo ng serve sessão99392. Regressão backend/Jasper colunas novas sessão80376. Próxima ação: conferir99392/80376, executar novamente runner E2E com env protegido e fixture/limpeza; renderizar PDF atualizado e comparar referência. Grupo parcial e objetivo ativo.


## Ciclo Grupo 09 — agrupamentos e filtro de responsável

Regressão anterior sessão80376 terminou BUILD SUCCESS 2/2 (onze colunas Jasper/controlador). Implementados agrupamentos DATA/CLIENTE/VEICULO/ORCAMENTISTA na consulta, seleção Angular e quebra Jasper; filtro funcionarioIds usa responsável da última versão do orçamento. Datas/joins/situações parametrizados e tenant da OS obrigatório. Inspeção psql confirmou orcamentos.id/ordem_servico_id/responsavel_orcamento_id/versao, sem empresa_id; corrigido join lateral para usar FK ordem_servico_id da OS já limitada à empresa, enquanto funcionário é limitado por empresa.

Novas alterações ainda pendem teste runtime. Maven sessão46423 começou antes da correção final do join, conferir conclusão e reexecutar se necessário; Angular99392 ainda Building na última consulta. Próximo ciclo: concluir build, compilar versão final e reiniciar Spring identificado para validar quatro agrupamentos e responsável autenticados com fixture/limpeza; E2E com fonte atual e comparação visual. Grupo parcial, objetivo ativo.


## Ciclo Grupo 09 — layout organizado e situações múltiplas

Regressão sessão46423 terminou BUILD SUCCESS2/2 após agrupamentos. Opções backend agora retornam empresaNome do repositório pela empresa do TenantContext; teste de opções atualizado com verificação da empresa. Tela reorganizada em Escopo/Conteúdo/Filtros avançados e ações; empresa autenticada exibida, situações múltiplas via checkbox passam array parametrizado ao backend. Essas últimas alterações ainda aguardam regressão62738 e Angular99392; não são consideradas visualmente aprovadas.

Próxima ação: conferir62738/99392, corrigir erros; carregar backend atualizado e rodar E2E com fonte atual. Depois comparar09/09.1/09.2 e PDF; completar itens/detalhamento e regras comprovadas, registrar somente PF/T/Saída/Subgrupo que continuarem indefinidos. Objetivo ativo, grupo parcial, nenhum commit.


## Grupo 09 — grupos visíveis e lacunas específicas

Regressão62738 passou2/2. Frontend99392 operacional; E2E14653 em execução, verificar resultado e limpeza. Implementadas chaveGrupo separada do rótulo (evita agrupar homônimos) e exibição Angular de grupos/subtotais. Últimas alterações pendem compilação/runtime/visual.

Schema: produtos só apresenta categoria_id; grupos_pecas/subgrupos_pecas existem mas vínculo com produtos não foi comprovado. Itens não apresentam identificação explícita PF/terceiro. Permanecem BLOQUEADO os requisitos de peças fornecidas, terceiros e grupo/subgrupo. Continuar demais funcionalidades independentes. Próximo passo: concluir14653 e limpeza; compilar mudanças recentes, validar agrupamentos/chaves e comparar telas/PDF.


## Ciclo Grupo 09 — falha de seletor e datas brasileiras

E2E14653: login real, menu, rota e opções tenant12 passaram; falhou em getByLabel Cliente por nome acessível implícito incluir opções do select. Limpeza finally removeu1 produto/1 serviço/1OS e confirmou0resíduos. Corrigidos aria-label explícitos Cliente/NCM/Orçamentistas. DOM de falha sanitizado. Captura movimento-diario-09-navegacao.png aberta: código servido ainda era layout anterior; datas apareciam mm/dd.

Corrigidas entradas para dd/mm/aaaa com parsing/validação de calendário e updateOn blur; E2E atualizado para14/11/2026. Últimas mudanças aguardam compilação/HMR99392 e novo E2E. Não declarar aprovação visual. Próxima etapa: conferir compilação atual, reiniciar Spring para carregar chaveGrupo/empresaNome/joins finais e executar runner E2E com fixture/limpeza; comparar capturas finais e PDF.


## Ciclo Grupo 09 — regressão atual e teste de conteúdo

Maven7697 terminou BUILD SUCCESS2/2. Acrescentado teste Jasper naoFundeGruposComMesmoNomeEReiniciaSubtotais: chaves1/2 com rótulo igual, dois subtotais e valores50/100/150, locale pt-BR explícito. Teste novo ainda NÃO executado (foi adicionado após compilação do ciclo7697).

Spring anterior32095 encerrado para carregar versão atual; novo Spring sessão4335 com .env local protegido. Frontend99392 segue vivo/recompilando na última consulta. Próxima ação: aguardar4335/99392, validar API com quatro agrupamentos e fixture+limpeza, executar teste Jasper novo e E2E com aria-label/datas brasileiras, comparar screenshots e PDF atualizado. Nenhum novo grupo validado, objetivo ativo.


## Grupo 09 — sintético, CSV e teste de conteúdo

CSV alinhado às11 colunas da tabela, com diferença apenas quando custo conhecido. Implementada opção sintetico no Angular/PDF/Jasper; suprime linhas detalhadas e preserva grupos/subtotais. Ainda sem validação E2E/visual. Matriz registra REL-09-PF/T/GR como BLOQUEADO; enviada questão de tratamento de registros antigos, resposta pendente, continuar independentes.

Teste35545:3 executados,1 erro no novo teste de conteúdo (Jasper modifica Map.of imutável). Corrigido para HashMap mutável, mantendo assertions de separação de grupos e totais; exigir rerun. Spring4335 inicializa versão atual, frontend99392 em recompilação. Próximo ciclo: rerun3testes, verificar runtime, fixture e agrupamentos/PDF, E2E com fonte atual e limpeza. Objetivo ativo, grupo parcial.


## Grupo09 — teste de conteúdo aprovado e rodapé visual

Maven77710 passou3/3 incluindo conteúdo/subtotais/homônimos. E2E14090 falhou em seletor Cliente ambíguo entre rádio e combobox; corrigido teste para getByRole combobox. Limpeza finally0resíduos. Novo E2E38085 em execução (versão ampliada agrupamentos/CSV). Captura09-navegacao aberta mostrou datas br e empresa correta, mas rodapé cobria formulário. Corrigido: ações transferidas ao footer abc-actions do shell via ViewChild; footer sticky do componente removido. Exigir recompilação e nova captura. Próximo ciclo: conferir38085/limpeza; validar rodapé corrigido e novas opções agrupadas/CSV/PDF; conferir que runtime carrega sintetico antes de aprovar. Grupo parcial/objetivo ativo.


## Grupo09 — E2E ampliado aprovado e PDF inspecionado

E2E38085 passou1/1 em51.6s: login real, menu, tenant12, filtro cliente, fixture2linhas total175.50, agrupamentos Cliente/Veículo/Orçamentista com chaveGrupo, CSV e PDF. Limpeza1produto/1serviço/1OS e0resíduos. Evidências movimento-diario-09-frontend.png, .csv e -09-e2e.pdf. PDF renderizado em -09-e2e-render.png e aberto:11colunas/grupo/subtotal corretos, ainda divergências de cabeçalho/ordem de colunas/totalizadores; sem aprovação visual. Screenshot foi anterior à correção do rodapé, exige nova captura.

Jasper agora tem caixa de cabeçalho/emissão, títulos de colunas repetidos por grupo e totais de quantidade/custo/venda/diferença. Custos e diferenças totais ficam vazios quando há custo desconhecido; proteção para null no estado vazio. Regressão98964 em execução; último ajuste null posterior ao início exige confirmar versão testada/reexecutar se necessário. Próximo ciclo: concluir98964, validar PDF com dados/vazio/sintético, renderizar e comparar, confirmar frontend rodapé compilado e repetir captura/E2E afetado. Objetivo ativo, grupo parcial.


## Grupo09 — estados vazio/sintético e rodapé

Regressão98964 terminou BUILD SUCCESS3/3 com totalizadores anteriores. Adicionado teste Jasper preencheEstadoVazioESinteticoSemInventarCustos: estado vazio produz página; sintético suprime identificação/descrição de detalhe e preserva subtotal25.00. Nova execução sessão68232, não aprovada ainda. E2E ampliado verifica rodapé abc-actions y>700 em viewport1567x838 e tabela sintética sem detalhes, mais screenshot sintético.

Spring anterior4335 encerrado; novo73394 PID10800 carrega endpoint sintetico e confirma PostgreSQL5434/nerisys/public369 e349 migrations. Em inicialização na última consulta. Frontend99392 compilou correção de rodapé. Próximo ciclo: concluir68232 e73394, rodar runnerE2E atualizado comfixture/limpeza; gerar PDF vazio/sintético/analítico e comparar renderizações, concluir itens independentes antes de avançar. Grupo parcial/objetivo ativo.


## Grupo09 — E2E sintético/rodapé e defeito vazio corrigido

Maven68232 passou4/4. E2E69398 passou1/1 em50.9s cobrindo rodapé y>700, agrupamentos, CSV, tabela sintética e PDF; limpeza0resíduos. PDF vazio real GET200/0linhas/3424bytes renderizado e aberto revelou null em grupo/subtotais. Corrigido template para NoDataSection explícito com empresa/período/mensagem; teste reforçado para proibir texto null e exigir mensagem vazia. Ainda requer rerun/renderAPI atualizado. Atalhos e período unificado ajustados, sem comparação final aprovada. Próximo ciclo: regressão template vazio, gerar e renderizar PDF vazio atual; abrir screenshots de rodapé/sintético e comparar referências; concluir independentes/registrar regras específicas.


## Grupo 10 — OS x Financeiro

**Status: APROVADO — 6/6 controles da matriz validados em DEV.**

Referências identificadas: 10/10.1 PNG e PDFs A4 paisagem. A tela Angular e o controller Spring usam a empresa da sessão e os campos/relacionamentos existentes; nenhuma migration foi necessária. Esta validação cobre os seis critérios independentes da matriz REL-10. Os grupos 11–54 seguem pendentes e não foram homologados nesta etapa.

- **Escopo/período:** Playwright autenticado passou pelos atalhos Hoje, Ontem, Últimos 7 dias, Últimos 30 dias e Este mês, verificou datas personalizadas e recebeu empresa 1 da sessão em `/opcoes` e no relatório.
- **Modelo:** dados QA persistidos produziram 2 linhas em Visão geral; o modo sem financeiro/valor divergente excluiu a linha conciliada pelo bruto e incluiu a ordem sem financeiro. O filtro “Somente O.S. sem financeiro” retornou apenas quantidade zero.
- **Referência temporal:** Entrega, Autorização e Fechamento foram consultados individualmente nas datas 03, 05 e 06/12/2026, com as datas esperadas na resposta.
- **Valores:** fixture sem título: O.S. 200, bruto/líquido 0, “SEM FINANCEIRO”; fixture conciliada: O.S. 100, bruto 100, líquido 95; classificação “CONCILIADO” em bruto e “VALOR DIVERGENTE” em líquido.
- **Filtros:** seleções por orçamentista/funcionário e tipo documental retornaram somente a ordem financeira esperada. A API manteve `empresa_id` do TenantContext.
- **Exportações:** CSV contém ambas as ordens e os valores do relatório. PDF Jasper da API (`application/pdf`, 5.044 bytes, uma página) foi renderizado com Poppler e verificado: identificação, período, valores `R$ 100,00`/`R$ 95,00`, totais, estados, número integral da O.S. e paginação. O template tem estado vazio coberto pelo teste Java.
- **Testes:** `scripts/dev/test-relatorio-os-financeiro.sh` passou (2/2 Playwright, incluindo autenticação real; relatório 13,2 s); `RelatorioOsFinanceiroJasperTemplateTest` passou (1/1); a regressão Jasper de Clientes já executada passou (2/2). Uma tentativa intermediária expirou ao tentar fechar o último multiselect; o teste foi reorganizado para isolar estados, sem mudanças de regra de produto, e a repetição final passou.
- **Banco:** PostgreSQL DEV `127.0.0.1:5434/nerisys`, schema `public`, PostgreSQL 16.16; 31 migrations Flyway, versão mais recente 386, nenhuma pendente. Fixtures foram inseridas numa transação e removidas pelo trap do runner; seis consultas de resíduo retornaram zero.
- **Evidências:** `FrontEnd/playwright/artifacts/os-financeiro-10.csv`, `os-financeiro-10.pdf`, `os-financeiro-10.png`; teste Playwright `FrontEnd/tests/10-relatorios/central-relatorios/os-financeiro.spec.ts`; teste Jasper `backend/src/test/java/com/neritech/saas/relatorios/RelatorioOsFinanceiroJasperTemplateTest.java`.

Próximo controle do inventário: Grupo 11 — OS x Nota fiscal. A fonte de NFS-e continua uma pendência de negócio específica daquele grupo.


## Grupo 11 — OS x Nota fiscal

**Status: PARCIAL — 5/6 controles aprovados; 1 bloqueado pela ausência de fonte fiscal persistida para NFS-e.**

As referências 11 e 11.1 foram analisadas no checkpoint anterior. A matriz/inventário referenciam arquivos em um caminho Windows que não está presente no checkout atual; a tela DEV e os PDFs gerados foram inspecionados, sem alegar comparação visual direta com os originais. O PDF de referência tem metadados A4 paisagem.

**Correções confirmadas:** a filtragem agora aplica precedência CANCELADA antes de AUTORIZADA, inclusive quando `fin_nfe.cancelada=true`; `DENEGADA` aparece como `NEGADA`; “O.S. sem nota” inclui somente O.S. finalizada ou aprovada, conforme o texto da tela; o período acima de 12 meses é recusado no formulário e no servidor. O JRXML teve a ordem de bandas corrigida e os campos da empresa ajustados para aparecer no cabeçalho preenchido e vazio. O PDF usa `pt-BR`. O reconhecimento do processo Angular nos scripts DEV foi alinhado ao nome real `ng serve --configuration=development`, permitindo identificar configuração/health para reutilização segura.

**Controles:** `REL-11-ESCOPO`, `REL-11-OS`, `REL-11-NFSTATUS`, `REL-11-FINANCEIRO` e `REL-11-PDF` estão `APROVADO`. `REL-11-NFTIPOS` está `BLOQUEADO`: NF-e (modelo 55) e NFC-e (65) passaram; NFS-e não possui entidade/tabela de origem fiscal no domínio consultado, então a opção fica desabilitada e o controller recusa a seleção direta.

**Execução DEV:** PostgreSQL 16.16 em `127.0.0.1:5434/nerisys`, schema `public`; Flyway 31 migrations, versão 386, sem pendências; sessão real QA identificou empresa 1. Fixtures transacionais incluíram 12 O.S., oito documentos fiscais e um título a receber. Ao final, a verificação pós-limpeza retornou zero O.S., faturas, NFe, títulos e status QA residuais. Nenhuma migration foi necessária.

**Testes e evidências:** `bash scripts/dev/test-backend.sh -Dtest=RelatorioOsNotaControllerTest,RelatorioOsNotaJasperTemplateTest` passou 5/5 em 6,7 s. `bash scripts/dev/test-relatorio-os-nota.sh` passou 2/2 Playwright (setup de autenticação real e E2E da tela; teste funcional 13,7 s). Cobriu cinco atalhos, três datas de referência, período personalizado/limite, quatro situações de O.S., sete estados fiscais, dois modelos NF, filtro financeiro, ausência de nota, tabela renderizada e PDF. Os PDFs preenchido/vazio têm 3.996/1.969 bytes; extração e renderização confirmam empresa, O.S., `R$ 1.234,56`, total, página e mensagem sem dados, sem `null`. Evidências: `FrontEnd/playwright/artifacts/os-nota-11.png`, `os-nota-11.pdf`, `os-nota-11-vazio.pdf`, `os-nota-11-pdf.png`, `os-nota-11-pdf-vazio.png`.

Durante a execução, o Playwright encontrou e motivou a correção da precedência de cancelamento e da validação local de período; antes da execução E2E, o startup identificou o marcador Angular incompatível e os scripts foram corrigidos. A suíte final passou e a limpeza foi comprovada. O startup DEV levou 87 s nesta execução, com 57 s de compilação/health do Angular; a suíte Playwright levou 25 s. Próximo grupo: **12 — Venda direta**.


## Grupo 12 — Venda direta

**Status: PARCIAL — 13/18 controles aprovados (72,2%); 2 pendentes e 3 bloqueados.** Não declarar homologação integral.

### Escopo e implementação

A tela consulta ordens `VENDA_PRODUTO` da empresa autenticada e oferece três modelos, situações, vendedor/cliente, CSV e PDF. O período aceita até 12 meses e tem cinco atalhos. As referências sem campo/regra persistidos (data de venda, cancelamento e etiqueta vinculada) ficam desabilitadas na interface e são recusadas pela API. O controller usa `TenantContext`; PDF Jasper A4 retrato exibe empresa, linhas, valores e estado vazio. Sem migrations.

Correções implementadas: agrupamento por vendedor e localidade `pt-BR` no PDF; limites e validações de período/status; escapes de fórmulas CSV; revogação tardia de URL PDF; desabilitação justificada de filtros sem suporte persistido; layout responsivo; Escape do multiselect fecha o painel interno sem fechar o diálogo; exportações só habilitam após resultado. A auditoria Axe encontrou três contrastes abaixo de AA e semântica duplicada (`main`/`banner`); as cores de texto auxiliar passaram a `#667085` e os wrappers duplicados foram trocados por contêineres comuns.

### Validação mais recente

- Ambiente: PostgreSQL DEV `127.0.0.1:5434/nerisys`, PostgreSQL 16.16; `SELECT 1`; Flyway 31 migrations, versão 386, sem pendências; backend e Angular responderam health checks. Nenhuma alteração de schema.
- `bash scripts/dev/test-relatorio-venda-direta.sh --start`: Playwright 4/4 (setup de autenticação real, fluxo funcional, benchmark e isolamento QA entre duas empresas), 43 s de testes, 127 s totais incluindo inicialização/health. O scan Axe retornou zero violações.
- Uma execução intermediária sem `--start` parou no health check porque o backend já não estava ativo; fixture foi limpa. Reexecução com `--start` validou serviços e passou. Limpeza final: 555 ordens (cinco funcionais e 550 de benchmark), cliente QA secundário e funcionário sintético removidos; bloco `DO` confirmou ausência de resíduos.
- Os cinco testes unitários `RelatorioVendaDiretaControllerTest` foram executados anteriormente e passaram; backend permaneceu sem alteração desde então, portanto a evidência é reutilizada.
- Um reteste de acessibilidade reprovou somente o marco banner duplicado após corrigir contraste e main; a correção subsequente foi validada na rodada final aprovada.

### Matriz

17 controles existentes: 12 aprovados, 1 pendente, 3 bloqueados; foram acrescentados controles independentes para acessibilidade (aprovado) e desempenho (pendente). Total atual: 18; aprovados 13, pendentes 2, bloqueados 3; nenhum reprovado ou não aplicável.

- Pendente `REL-12-FILTRO-CLIENTE`: evidência de cliente único existe, mas alternância/combinação entre clientes distintos não foi comprovada. Três tentativas de interação já foram usadas; não repetir sem uma estratégia diferente.
- Pendente `REL-12-PERFORMANCE`: benchmark representativo executado: cinco consultas para 50 linhas deram mediana de 121 ms e máximo/P95 aproximado de 165 ms; 500 linhas, mediana de 207 ms e máximo/P95 aproximado de 296 ms (intervalo de 364 dias, respostas 200 e totais conferidos). Falta o orçamento P95 oficial para comparação/aprovação; as durações E2E completas não substituem essa meta.
- Bloqueado `REL-12-DATAS-INDISPONIVEIS`: domínio não persiste datas próprias de venda/cancelamento.
- Bloqueado `REL-12-ETIQUETAS`: não existe associação persistida entre etiqueta e venda.
- Bloqueado `REL-12-PERMISSOES`: não há usuário QA autenticado sem privilégio; não modificar permissões de contas existentes.

### Aplicabilidade do catálogo de 42 seções

Aplicáveis: **01–09, 12–15, 18–33, 35–42** — total de 37, cobrindo ambiente, análise, regras, filtros, status, vínculos consultados, integridade, API/DB, arquitetura, segurança, permissões, tenant, privacidade, interface, formulários, feedback, responsividade, acessibilidade, desempenho, relatório/exportação, Playwright, cenários negativos, correção, evidências, checkpoint e parecer.

Não aplicáveis, com justificativa: **10** (a tela não recebe documentos brasileiros nem campos sujeitos a máscaras); **11** (relatório somente leitura, sem CRUD); **16** (não cria nem finaliza venda, apenas consulta o ciclo já persistido); **17** (não grava nem dispara efeitos em módulos dependentes); **34** (sem integração externa). O uso de dados de clientes em relatórios/exportações continua coberto por segurança e LGPD (23 e 26).

### Evidências

Fixtures SQL e runner: `qa-referencias/relatorio/fixtures/grupo12-criar.sql`, `grupo12-limpar.sql`, `scripts/dev/test-relatorio-venda-direta.sh`. E2E: `FrontEnd/tests/10-relatorios/central-relatorios/venda-direta.spec.ts`. PDFs/CSV locais: `FrontEnd/playwright/artifacts/venda-direta-12.pdf` (4.855 bytes), `venda-direta-12-vazio.pdf` (1.953 bytes), `venda-direta-12-empresa-b.pdf` (3.826 bytes), CSVs de ambas empresas e `venda-direta-12-performance.json` com métricas agregadas sem dados pessoais. PDFs A4 retrato, uma página; conteúdo e isolamento conferidos por extração textual. Capturas responsivas 320, 375, 390, 768, 1024, 1280, 1440 e 1920 px. Os artefatos contêm dados sintéticos QA e ficam fora do commit.

Arquivos de produto: `FrontEnd/src/app/routes/relatorios/relatorio-venda-direta/`; `FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/`; `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioVendaDiretaController.java`; `backend/src/main/resources/reports/venda_direta_relatorio.jrxml`. Nenhuma conclusão integral enquanto houver pendências/bloqueios aplicáveis.


## Grupo 13 — VD x Financeiro

**Status: PARCIAL — 8/9 controles aplicáveis aprovados (88,9%); 1 bloqueado. Não declarar homologação integral.** A pendência é a referência por data própria de venda, que exige fonte e regra de negócio persistidas. Implementação, testes e evidências estão versionados na branch `neritech/master` pelo commit `bfe6a87a`.

### 1. Analisar

Referências: `13 - VD x Financeiro.png`, `13.1 - VD x Financeiro.png`, `13.2 - VD x Financeiro.png` e PDFs 13/13.1. Backend consulta apenas O.S. `VENDA_PRODUTO` e relaciona o título pelo número da venda e empresa. `criarTituloVendaDireta` confirma a associação; a unicidade do título por empresa e número exige títulos QA próprios. Nenhuma migration necessária.

Aplicabilidade das 42 seções do catálogo para este alvo:

| Seção | Decisão | Motivo |
|---:|---|---|
| 01 | Aplicável | Identificar rota, Grupo 13 e checkpoint existente. |
| 02 | Não aplicável | Perfil profissional não cria critério funcional de produto. |
| 03 | Aplicável | Diretrizes governam escopo, DEV e continuidade. |
| 04 | Aplicável | PostgreSQL, Flyway, backend, Angular e Playwright são dependências diretas. |
| 05 | Aplicável | Rastrear tela, API, controller, query, Jasper e tabelas relacionadas. |
| 06 | Aplicável | Inventariar filtros, modelos, ações, resultado e exports. |
| 07 | Aplicável | Critérios independentes registrados na matriz. |
| 08 | Aplicável | Comparação venda/título, estados e datas são regras do relatório. |
| 09 | Aplicável | Período, seleção de situações, modelos e filtros têm validação observável. |
| 10 | Não aplicável | Tela somente leitura; não recebe CPF, CNPJ ou outros documentos mascarados. |
| 11 | Não aplicável | Relatório não executa CRUD de negócio; fixture tem cleanup separado. |
| 12 | Aplicável | Visualizar, Resetar filtros e exportações são ações da tela. |
| 13 | Aplicável | Períodos, consultor, tipo documental e ordenação filtram a consulta. |
| 14 | Aplicável | Abertas, autorizadas e canceladas alteram o resultado. |
| 15 | Aplicável | Dependência direta entre venda direta e título a receber foi confirmada. |
| 16 | Aplicável | Login, filtro, consulta e download são uma jornada integrada. |
| 17 | Não aplicável | Nenhuma tela consumidora ou módulo externo foi alterado; leitura não tem efeito colateral. |
| 18 | Aplicável | Fixture PostgreSQL é removida e validada sem resíduos ao final. |
| 19 | Aplicável | Controller Spring valida regras e aplica TenantContext. |
| 20 | Aplicável | Endpoints de opções, consulta e PDF são chamados pela tela. |
| 21 | Aplicável | PostgreSQL DEV, integridade e estado Flyway foram conferidos; sem migration. |
| 22 | Aplicável | Revisão focada na implementação Angular, Spring e Jasper tocada. |
| 23 | Aplicável | Acesso anônimo é negado e endpoints exigem autorização. |
| 24 | Aplicável | Administrador QA real autenticou e consultou; regra `@PreAuthorize` conferida. |
| 25 | Aplicável | QA 01 e QA 02 foram autenticados para verificar isolamento. |
| 26 | Aplicável | Massa e artefatos usam somente dados sintéticos; credenciais não entram no Git. |
| 27 | Aplicável | Estados, rótulos, contraste e ações da interface foram revisados. |
| 28 | Aplicável | Hierarquia e textos do relatório na tela e PDF foram inspecionados. |
| 29 | Aplicável | Campos de filtro são formulário; não há modal/drawer próprio nesta tela. |
| 30 | Aplicável | Erros, loading, vazio, stale result e gates de exportação têm estado verificável. |
| 31 | Aplicável | Reflow e overflow conferidos em 320, 768 e 1280 px. |
| 32 | Aplicável | Axe sem violações; controles por rótulo e estado ARIA testados. |
| 33 | Não aplicável | Não há SLO ou limite de desempenho de produto definido; consulta já tem limite de 5.000 linhas e a execução funcional foi medida. |
| 34 | Não aplicável | Não há integração externa neste relatório. |
| 35 | Aplicável | CSV e PDF Jasper são saídas centrais do alvo. |
| 36 | Aplicável | Playwright usa o formulário de login DEV real e sessão QA. |
| 37 | Aplicável | Suíte direcionada executa os controles afetados; não houve regressão completa sem justificativa. |
| 38 | Aplicável | Fixture cobre ausência, conciliação, divergência e estados negativos. |
| 39 | Aplicável | Uma falha transitória de seleção foi retestada; controles independentes continuaram. |
| 40 | Aplicável | CSV, PDF, captura de tela e relatórios de execução foram guardados. |
| 41 | Aplicável | Matriz e checkpoint refletem aprovação parcial e bloqueio real. |
| 42 | Aplicável | Alterações revisadas e commitadas na branch `neritech/master` (`bfe6a87a`). |

### 2. Implementar e corrigir

Mantidas as correções da retomada: referência “Venda” desabilitada com explicação do campo ausente; actions dependentes de consulta; filtros invalidam resultado anterior; CSV neutraliza fórmulas e revoga Blob URL; PDF Jasper usa pt-BR, linhas com altura ajustada e valores legíveis. Axe não apontou violações. A rota é protegida por `ADMIN` ou `perm_relatorio_visualizar_relatorios`.

### 3. Testar e retestar

Fixture `grupo13-criar.sql`: seis O.S., cinco títulos, dois tipos documentais e dois vendedores sintéticos na empresa QA 01. A limpeza removeu `DELETE 5` títulos, `DELETE 6` O.S., `DELETE 2` tipos e `DELETE 2` funcionários; bloco `DO` final confirmou zero marcadores residuais.

Reteste final direcionado executado com `bash scripts/dev/test-relatorio-vd-financeiro.sh --start`: 3/3 (setup de login + E2E principal + isolamento QA02), zero instáveis/falhas; suíte 32,4 s e `test.sh` 116 s. Startup/health DEV 83 s (backend 27 s, Angular 56 s); PostgreSQL `127.0.0.1:5434/nerisys`, versão 16.16, `SELECT 1`, 31 migrations, v386, nenhuma pendente. Nenhuma migration foi aplicada. Antes do ciclo, a fixture residual foi conferida (6 O.S., 5 títulos, 2 funcionários e 2 documentos, todos criados pela conta QA da fixture) e limpa; o ciclo final recriou e removeu os registros com verificação zero.

O E2E cobriu autenticação admin, negação anônima, Axe, atalhos e datas, modelos, vendedor B isolado e combinação A+B, situações, consultor/documento, Autorização vs Financeiro, seleção sem títulos, ordenação, vazios, limites de período, reset, CSV com BOM/proteção de fórmulas, PDF, QA02 isolada e reflow 320/768/1280. O multiselect foi exercitado pela busca acessível e teclado (seta para baixo/Enter). Um teste anterior falhou porque o locator do botão Reset usava nome exato; foi ajustado para o rótulo real e aprovado. A tentativa subsequente encontrou fixture QA13 residual de uma execução interrompida; os registros foram confirmados como pertencentes à fixture e limpos antes do reteste final.

Teste Java `RelatorioVdFinanceiroJasperTemplateTest`: 1/1 aprovado após o último ajuste JRXML; PDF com e sem linhas, campos longos, totais, moeda pt-BR, A4 595×842 e uma página. PDF real do E2E: `FrontEnd/playwright/artifacts/vd-financeiro-13.pdf`; Poppler confirmou A4, uma página, valores/status e totais. CSV real preserva BOM, linhas selecionadas e prefixa com apóstrofo o texto de QA iniciado por `=`. Capturas salvas; sem sessão ou token em evidências.

### 4. Validar

Sem alterações no schema. O relatório só consulta dados; fixture sintética foi limpa. A data “Venda” continua desativada na interface e recusada pelo controller; data de cadastro não foi usada como substituta. QA02 autenticou pelo formulário e recebeu empresa/opções/resultados próprios, sem qualquer marcador QA13 da empresa 1. O teste comprovou admin permitido e anônimo negado; não afirma ter testado cargos não administradores.

Arquivos de evidência: `FrontEnd/playwright/artifacts/vd-financeiro-13.csv`, `vd-financeiro-13.pdf`, `vd-financeiro-13.png`, `vd-financeiro-13-pdf.png`, `FrontEnd/test-results/results.json`, `results.xml` e relatório Java Surefire. CSV confirmado com BOM UTF-8, dez colunas, duas linhas e neutralização do valor iniciado por `=`. PDF real renderizado e inspecionado: A4, uma página, duas linhas, estados e totais coerentes. A conferência PostgreSQL após o cleanup confirmou zero títulos, O.S., funcionários e documentos QA13. Arquivos temporários de trace de tentativas anteriores permanecem sob `FrontEnd/test-results/` e não devem ser commitados.

### 5. Homologar e continuidade

Matriz Grupo 13: 8 `APROVADO` de 9 controles aplicáveis e 1 `BLOQUEADO` (`REL-13-DATA-VENDA`); portanto não há homologação integral. Próximo passo dependente de negócio: definir e persistir a data oficial da venda direta. Os controles tecnicamente executáveis estão cobertos; retomar no controle bloqueado quando a fonte de data existir. Próxima tela catalogada é Grupo 14, sem escopo nesta retomada.

## Grupo 14 — Clientes

**Status: PARCIAL — 3 controles APROVADOS e 2 BLOQUEADOS.** A tela está funcional para os controles independentes já verificáveis; não declarar homologação integral enquanto persistirem os bloqueios abaixo.

### 1. Analisar

- Escopo aplicável: filtros de perfil, endereço, veículo, cadastro/aniversário, recomendações, consulta e exportações desta tela. Critérios fiscais, financeiros e de escrita não se aplicam: o relatório é somente leitura e não exige migration.
- Dados relevantes: `cliente`, `enderecos_clientes`, `veiculos`, `marcas_veiculos` e `modelos_veiculos`, todos filtrados pela empresa do `TenantContext`. A análise detectou que marcas/modelos não têm coluna `ativo` e que filtrar cidade e veículo por linhas independentes permitiria falsos positivos; a consulta foi corrigida para usar relações existentes e predicados correlacionados.
- Bloqueios de domínio: `recomendacoes_cliente` não persiste a associação a cliente; a referência não fornece ano-alvo para o checkbox “Considerar o ano”. A implementação atual usa o ano-calendário corrente, mas a regra do produto precisa confirmar se esse é o significado pretendido.

### 2. Implementar e corrigir

- Corrigidos o carregamento tenant-scoped de marcas/modelos, filtros de cidade e marca/modelo aplicados à mesma linha de endereço/veículo, conversão `DD/MM` para `MMDD` e intervalos de aniversário que atravessam dezembro/janeiro.
- Corrigidos parâmetros opcionais que chegavam como texto `undefined`, estado obsoleto de resultados ao alterar filtro, mensagens de erro, neutralização de fórmulas no CSV e liberação do Blob após download. Ajustados contraste e landmarks/títulos acessíveis.
- Recomendações selecionadas são recusadas com HTTP 422 e mensagem explícita, em vez de associar clientes por suposição. Não houve alteração de schema.

### 3. Testar e retestar

- Executado `bash scripts/dev/test-relatorio-clientes-cadastro.sh` com autenticação real no DEV, PostgreSQL DEV, backend e frontend existentes; Playwright focado passou 2/2 (setup de autenticação e cenário de produto), sem falhas ou testes ignorados. A rodada levou aproximadamente 24 s no Playwright; health check do backend aproximadamente 1 s. Não houve nova regressão completa.
- O cenário cobriu filtros PF/PJ, situação e gênero; dependência estado/cidade e marca/modelo; período inclusivo de cadastro; aniversário normal, atravessando o ano e checkbox de ano corrente; data inválida; bloqueio de recomendações; CSV com BOM e neutralização de fórmula; PDF, alteração de filtro sem export obsoleto; axe sem violações; login real da Empresa B e isolamento dos marcadores entre empresas.
- PDF real foi extraído: contém o registro sintético e total 1; Poppler confirmou uma página e o render foi inspecionado. Capturas desktop e viewport 390 × 844 foram inspecionadas. Fixture de tenants 1 e 2 foi limpa pelo runner com trap; nenhuma credencial foi incluída nas evidências.

### 4. Validar

- PostgreSQL DEV 16.16 em `127.0.0.1:5434/nerisys`, schema `public`, saudável; Flyway sem pendências na versão do ambiente (31 migrations, v386). Backend `/api/actuator/health/readiness` respondeu 200/UP; frontend respondeu 200. A execução usou exclusivamente DEV. Sem migration nova.
- Evidências: `FrontEnd/tests/10-relatorios/central-relatorios/clientes-cadastro.spec.ts`; `scripts/dev/test-relatorio-clientes-cadastro.sh`; `qa-referencias/relatorio/fixtures/grupo14-criar.sql` e `grupo14-limpar.sql`; `FrontEnd/playwright/artifacts/clientes-cadastro-14.png`, `clientes-cadastro-14-mobile.png`, `.csv`, `.pdf` e `-pdf-render.png`.
- A referência PDF não está disponível como arquivo nesta rodada; o PDF gerado foi validado por conteúdo, número de páginas e renderização, mas não foi declarado visualmente equivalente ao documento de referência.

### 5. Homologar e continuar

Matriz atualizada em `matriz-requisitos.csv`: `REL-14-PERFIL`, `REL-14-LOCALIZACAO-VEICULO` e `REL-14-PDF` APROVADOS; `REL-14-DATAS` BLOQUEADO até confirmação do significado do ano; `REL-14-RECOMENDACOES` BLOQUEADO até existir vínculo persistido cliente–recomendação. A tela não está integralmente homologada. O próximo controle independente é Grupo 15 — Clientes sem movimentação; retomar os dois bloqueios quando houver regra/fonte de dados.

## Grupo 15 — Clientes sem movimentação

**Status: PARCIAL — 8/10 controles aplicáveis APROVADOS, 1 PENDENTE e 1 BLOQUEADO (80%).** Checkout base `6d51694a`, branch `neritech/master`. A tela não está integralmente homologada.

### Aplicabilidade do catálogo de 42 seções

| Seção | Aplicabilidade | Justificativa para este relatório |
|---:|---|---|
| 01 | Aplicável | Retomada do checkpoint e identificação da rota Clientes sem movimentação. |
| 02 | Não aplicável | Perfil profissional da metodologia não cria critério funcional verificável. |
| 03 | Aplicável | Define branch, escopo DEV, preservação de alterações e continuidade. |
| 04 | Aplicável | PostgreSQL, backend, Angular e Playwright são dependências diretas. |
| 05 | Aplicável | Cadeia direta: rota, wrapper de relatórios, componente, service, controller, Jasper e tabelas. |
| 06 | Aplicável | Filtros, ações, tabela, CSV e PDF inventariados. |
| 07 | Aplicável | Controles e estados independentes registrados na matriz. |
| 08 | Aplicável | Regra de “movimentação” depende da data atribuída à O.S.; definição ausente foi bloqueada. |
| 09 | Aplicável | Datas, seleção de situações/tipos e inclusão de inativos foram exercitados. |
| 10 | Não aplicável | Não há entrada ou edição de documentos; CPF/CNPJ é saída somente de leitura. |
| 11 | Não aplicável | O relatório não cria, altera ou exclui dados de negócio. |
| 12 | Aplicável | Visualizar, resetar, atalhos, filtros e downloads têm comportamento testado. |
| 13 | Aplicável | Intervalo, situação, tipo e conjunto retornado são filtros centrais. |
| 14 | Aplicável | A classificação da O.S. usa aprovação e flags de finalização/cancelamento. |
| 15 | Aplicável | O relatório consulta diretamente clientes, ordens de serviço e seus tipos/status. |
| 16 | Não aplicável | Não executa jornada de atendimento ou alteração operacional; é relatório somente leitura. |
| 17 | Aplicável | Isolamento e consulta das relações diretas cliente–O.S. foram verificados; não houve expansão para outros módulos. |
| 18 | Aplicável | Fixture transacional foi criada e removida; cleanup confirmou zero marcadores. |
| 19 | Aplicável | Controller valida datas, filtros e tenant e executa a consulta persistida. |
| 20 | Aplicável | Opções, consulta e PDF usam endpoints próprios autenticados. |
| 21 | Aplicável | PostgreSQL DEV, integridade e estado Flyway foram validados; sem migration nova. |
| 22 | Aplicável | Revisão focada no Angular, controller e template Jasper tocados. |
| 23 | Aplicável | Acesso anônimo, validação de parâmetros e consulta parametrizada foram verificados. |
| 24 | Aplicável | Política admite ADMIN ou autoridade explícita; ramo de autoridade sem ADMIN ainda aguarda usuário QA próprio. |
| 25 | Aplicável | Empresas QA 01 e QA 02 foram autenticadas; lista, CSV e PDF da QA 02 não contêm marcadores da QA 01. |
| 26 | Aplicável | Fixtures usam marcadores sintéticos; documentos exportados não contêm dados reais nem credenciais. |
| 27 | Aplicável | Capturas desktop e 390 × 844 foram inspecionadas para hierarquia, navegação e ações. |
| 28 | Aplicável | Título, campos e legibilidade do PDF renderizado foram inspecionados; equivalência visual com PDF de referência não é alegada. |
| 29 | Aplicável | Formulário contém intervalo, chips e checkbox; não há modal ou drawer próprio. |
| 30 | Aplicável | Estado obsoleto, faixa de validação, gate de exportação e resultado vazio foram exercitados. |
| 31 | Aplicável | Capturas e revisão visual em desktop e viewport móvel; sem alegação de sweep de todas as larguras. |
| 32 | Aplicável | Axe não encontrou violações no conteúdo da tela. |
| 33 | Não aplicável | Não existe SLA de produto definido; consulta tem limite superior de registros e a rodada foi cronometrada. |
| 34 | Não aplicável | Não há integração externa neste relatório. |
| 35 | Aplicável | CSV e PDF Jasper são saídas diretas e foram validados por conteúdo e integridade. |
| 36 | Aplicável | Playwright autenticou pelo formulário real com usuários QA. |
| 37 | Aplicável | Foram usados E2E direcionado, teste UI complementar e evidência JUnit já existente; sem regressão geral. |
| 38 | Aplicável | Fixture cobre ausência de O.S., status, todos os tipos, limites do período, cancelamento, inatividade e dois tenants. |
| 39 | Aplicável | Uma pré-checagem interrompeu antes dos testes por backend parado; startup gerenciado restabeleceu o serviço sem repetir etapas aprovadas. |
| 40 | Aplicável | Resultados Playwright, CSV, PDF, capturas e render estão em evidências locais; artefatos não sensíveis foram mantidos fora do commit. |
| 41 | Aplicável | Matriz e checkpoint atualizados com status verificável e próximo controle. |
| 42 | Aplicável | Lote será revisado, commitado e publicado em `neritech/master`, sem incluir alterações alheias. |

### 1. Analisar

Referências examinadas: `15 - Cliente sem movimentação.png` e `15.1 - Cliente sem movimentação.png`. O escopo foi limitado ao relatório e às suas dependências diretas: clientes, O.S., status, tipo, empresa da sessão e exports. Dados relevantes permanecem em `cliente`, `ordens_servico` e `status_os`.

O controller consulta O.S. por `data_cadastro`. A referência informa período, mas não determina se “movimentação” significa abertura, autorização ou fechamento. Essa escolha não pode ser inferida da implementação; `REL-15-PERIODO` permanece BLOQUEADO até decisão do produto. Separadamente, limites inclusivos e validação de faixa têm evidência e controle aprovável.

### 2. Implementar e corrigir

- Tornada independente a carga de opções da empresa autenticada, por endpoint `/opcoes` desta tela; deixou de depender do endpoint de cadastro de clientes.
- Alinhados os dez tipos da interface com `TipoOS`, incluindo `VENDA_PRODUTO`, e corrigido o rótulo “Reparo”.
- Alterar qualquer filtro invalida resultados e exports anteriores; revisão da consulta impede que resposta/download antigo substitua estado atual.
- Período limitado a 12 meses, com ajuste de aniversário para anos bissextos; CSV usa BOM e neutraliza conteúdo que inicia fórmula.
- Corrigidos contraste de campos de data e estrutura semântica da tela. Nenhuma migration foi criada.

### 3. Testar e retestar

Última execução direcionada: `bash scripts/dev/test-relatorio-clientes-sem-movimentacao.sh --start`. Playwright: **3/3 aprovados**, 0 falhos, 0 ignorados e 0 instáveis; 34,7 s de suíte (setup de autenticação 8,8 s, E2E integrado 19,7 s, estado vazio UI 3,5 s). `test.sh` levou 64 s incluindo validação e startup. O backend foi iniciado em 28 s; PostgreSQL e Angular foram reutilizados.

O E2E integrado utilizou login real e PostgreSQL DEV. Cobriu os três estados, os dez tipos de O.S., abertura/aprovação/finalização/cancelamento, clientes sem O.S., O.S. fora do intervalo, os dois dias-limite, rejeição de período acima de 12 meses, checkbox de inativos, bloqueio de export obsoleto, CSV com BOM e neutralização de fórmula, PDF real e acesso anônimo negado. QA 02 autenticou independentemente; lista, CSV e PDF trouxeram seu marcador e nenhum marcador QA 01.

O segundo teste Playwright é somente de UI: intercepta a resposta da consulta para confirmar a mensagem quando `linhas` está vazio. Não substitui o E2E integrado. O teste JUnit existente `ClientesJasperTemplateTest` é parametrizado para `clientes_sem_movimentacao`, com e sem linhas: evidência Surefire de 05/12/2026, 2/2 aprovados em 2,13 s; template e teste não mudaram desde o SHA `155d304a`, por isso essa evidência foi reutilizada.

Uma tentativa anterior sem `--start` encerrou antes de iniciar Playwright porque o backend já estava parado; o trap removeu a fixture. A rodada final iniciou somente o backend gerenciado, reutilizou DB/Angular e passou. Fixture final: 4 status, 19 clientes e 16 O.S. sintéticos; cleanup removeu 16 O.S., 19 clientes e 4 status, com bloco final confirmando zero resíduos.

### 4. Validar

PostgreSQL DEV 16.16 em `127.0.0.1:5434/nerisys`, `public`, `SELECT 1` aprovado. Flyway: 31 migrations, versão V386, nenhuma pendente. Backend readiness e frontend responderam 200. Nenhuma migration ou alteração em HML/PRD.

Poppler confirmou o PDF QA 01 válido, A4, uma página, contendo fixture, período e total; CSV validou BOM/fórmula. CSV e PDF QA 02 foram extraídos pelo runner e validados quanto a marcador próprio e ausência de marcador QA 01. Render do PDF foi inspecionado; não havia PDF de referência disponível para declarar equivalência visual.

Evidências locais: `FrontEnd/playwright/artifacts/clientes-sem-movimentacao-15.png`, `-15-mobile.png`, `-15.csv`, `-15.pdf`, `-15-pdf-render.png`, `-15-empresa-b.csv` e `-15-empresa-b.pdf`; `FrontEnd/test-results/results.json`; Surefire `ClientesJasperTemplateTest`. Os arquivos gerados permanecem fora do commit. Não foi executada regressão completa porque só os controles deste alvo mudaram.

### 5. Homologar e continuar

Matriz atualizada: `REL-15-LIMITE`, `REL-15-CRITERIOS`, `REL-15-INATIVOS`, `REL-15-RESULTADO`, `REL-15-SEGURANCA`, `REL-15-TENANT`, `REL-15-EXPORTACAO` (CSV) e `REL-15-PDF` APROVADOS; `REL-15-PERMISSAO` PENDENTE porque o seed DEV contém grupos QA administradores, sem usuário não administrador para validar a autoridade explícita; `REL-15-PERIODO` BLOQUEADO pela decisão de domínio sobre a data de movimento. O próximo grupo independente é Grupo 16 — Veículos. Retomar os dois controles pendentes do Grupo 15 quando a regra temporal e um perfil QA de permissão estiverem disponíveis.

## Grupo 16 — Veículos

**Parecer DEV: PARCIAL — 7 de 9 controles aprovados; 1 pendente de perfil QA e 1 bloqueado pela indisponibilidade das referências originais.** O sistema continua no Grupo 17; este parecer não declara homologação integral do conjunto de relatórios.

### 1. Analisar

Escopo: relatório read-only de todos os veículos da empresa autenticada, campos apresentados, navegação, estado vazio, CSV, PDF Jasper, autenticação e isolamento. O inventário cataloga `16 - Veiculos.png` e `16 - veiculos.pdf`, mas os arquivos originais não estão no workspace atual. O checkpoint histórico registra exame da imagem; nesta retomada, sem o ativo original, não é possível reproduzir comparação visual ou validar fidelidade ao PDF de referência. O layout foi verificado funcionalmente em captura real.

A consulta original referenciava `veiculos.valor_estimado`, coluna ausente no schema. A correção removeu esse valor não suportado; nenhum preço ou estimativa foi inferido. A consulta passou a devolver todos os veículos, sem limite arbitrário, com joins tenant-scoped para cliente e catálogos. O ano vem do catálogo quando ligado e dos anos informados no veículo como fallback; relacionamentos de catálogo ausentes não ocultam a linha.

### 2. Implementar e corrigir

- Controller alinhado ao schema e aos dados existentes; tenant aplicado na entidade e nas relações.
- Tela lista os campos de veículo e representa campos/catálogos ausentes com `—`; resultados antigos não substituem consultas novas.
- CSV com BOM, 11 colunas, escape de aspas e neutralização de valores que possam ser interpretados como fórmula.
- PDF Jasper paisagem com dados, total e template compatível com linhas e fonte vazia.
- O contêiner horizontal da tabela tornou-se região nomeada e focável (`role=region`, `aria-label`, `tabindex=0`) após Axe apontar falha séria de teclado no estado com dados.
- Sem migration e sem alteração em HML/PRD.

### 3. Testar e retestar

- Maven `RelatorioVeiculosJasperTemplateTest`: **1/1 aprovado**, 2,058 s; template com dados e vazio.
- Playwright final via `bash scripts/dev/test-relatorio-veiculos.sh --start`: **3/3 aprovados**, 0 falhos/ignorados/instáveis; 29,3 s de suíte. Inclui autenticação real QA, consulta/exports/isolation e estado vazio. `test.sh`: 113 s; startup DEV: 83 s (backend 26 s, Angular 56 s).
- A suíte conferiu Axe no estado inicial e após consulta, menu expandido/selecionado, scroll horizontal em 390 × 844, lista QA 01 contra banco (4/4), lista QA 02 (1/1), anos fallback, CSV com BOM/fórmula neutralizada, PDF real e acesso anônimo negado.
- Um reteste reforçado encontrou `scrollable-region-focusable`; a correção foi validada pela execução integrada 2/2 e pela suíte final 3/3.
- Durante uma execução anterior, Playwright registrou `ERR_CONNECTION_REFUSED` no download PDF e o processo backend não respondeu ao health subsequente. O cgroup estava no limite observado (pico 8.590.176.256 bytes para teto de 8.589.934.592) e mostrava contador acumulado de 10 `oom_kill`, sem amostra anterior que prove aumento naquele instante. A rodada final usou `JAVA_TOOL_OPTIONS=-Xms256m -Xmx1536m` e `NODE_OPTIONS=--max-old-space-size=2048`; passou integralmente. Um intento posterior de regressão interrompeu no health antes de executar testes, após processo backend encerrar; a execução conjunta final foi aprovada.
- Fixtures sintéticas QA16 foram removidas em `trap`; cleanup excluiu 3 veículos, 2 clientes, 2 modelos, 2 anos e 2 marcas. O runner confirmou ausência de resíduos.

### 4. Validar

PostgreSQL DEV 16.16 em `127.0.0.1:5434/nerisys`, schema `public`; `SELECT 1`, integridade e Flyway aprovados, 31 migrations aplicadas até V386 sem pendências. API e Angular DEV saudáveis antes da suíte final.

Banco e API concordaram em 4 veículos QA 01 e 1 QA 02. O PDF QA 01 é válido, A4 paisagem, 1 página, total 4; PDF QA 02 tem somente seu veículo e total 1. Extração Poppler confirmou placa, marca, modelo, ano, cor, Renavam, chassi, cliente, status e km para os marcadores sintéticos. CSV QA 02 e PDF QA 02 não contêm sentinelas QA 01. Artefatos locais: `FrontEnd/playwright/artifacts/relatorio-veiculos-16.png`, `-mobile.png`, `.csv`, `.pdf`, `-pdf-render.png`, `-empresa-b.csv`, `-empresa-b.pdf`, `-counts.json` e extrações `.txt`; não versionar resultados, sessões ou credenciais.

### 5. Homologar e continuar

Matriz Grupo 16: `REL-16-VEICULOS`, `REL-16-EXPORTACAO` (CSV), `REL-16-PDF`, `REL-16-TENANT`, `REL-16-SEGURANCA`, `REL-16-INTERFACE` e `REL-16-ACESSIBILIDADE` **APROVADOS**; `REL-16-PERMISSAO` **PENDENTE** (seed QA disponível contém somente administradores; não se presume o ramo sem ADMIN); `REL-16-FIDELIDADE` **BLOQUEADO** (PNG/PDF originais catalogados não estão disponíveis no workspace para comparação). Alterações publicadas em `neritech/master`, commit `a7d679cd8e27fa062882bb94c547ec8021a28888`; SHA remoto confirmado. Próximo controle: Grupo 17 — Histórico de veículos, já implementado e ainda sem QA nesta trilha.

### Aplicabilidade das 42 seções

| Seção | Decisão | Justificativa |
|---|---|---|
| 01 | Aplicável | Identifica rota, relatório e tenant testado. |
| 02 | Aplicável | Perfil real ADMIN QA validado; ramificação por permissão segue pendente. |
| 03 | Aplicável | Continuidade DEV, preservação de alterações e testes direcionados. |
| 04 | Aplicável | PostgreSQL, Spring e Angular DEV foram iniciados/reutilizados e verificados. |
| 05 | Aplicável | Referências catalogadas; indisponibilidade atual impede comparação reproduzível. |
| 06 | Aplicável | Lista, estado vazio, CSV, PDF e menu inventariados. |
| 07 | Aplicável | Controles e resultados independentes atualizados na matriz. |
| 08 | Aplicável | Regra de lista completa e proibição de estimar valor sem fonte. |
| 09 | Aplicável | Campos exibidos são dados diretos de veículos e relações, sem entrada do usuário. |
| 10 | Não aplicável | Tela read-only; não recebe documentos ou campos com máscara. |
| 11 | Não aplicável | Relatório não cria, altera ou remove veículos. |
| 12 | Aplicável | Visualizar, exportar CSV e baixar PDF executados. |
| 13 | Aplicável | Tabela completa e rolagem horizontal móvel verificadas. |
| 14 | Aplicável | Status ativo/inativo dos veículos aparece no resultado. |
| 15 | Aplicável | Cliente, marca, modelo e ano são dependências diretas dos dados exibidos. |
| 16 | Não aplicável | Não há jornada operacional de O.S., check-in ou entrega nesta tela. |
| 17 | Aplicável | Validada navegação da tela e relações de cadastro efetivamente consultadas. |
| 18 | Aplicável | Fixture transacional foi isolada e removida com verificação de resíduos. |
| 19 | Aplicável | Controller Spring e Jasper alterados e validados. |
| 20 | Aplicável | Consulta e download autenticados e anonimamente protegidos. |
| 21 | Aplicável | PostgreSQL DEV e Flyway V386 validados; nenhuma migration nova. |
| 22 | Aplicável | Revisão concentrada no componente, serviço/controlador e Jasper tocados. |
| 23 | Aplicável | Autenticação, query parametrizada e saída CSV contra fórmulas verificados. |
| 24 | Aplicável | ADMIN validado; perfil sem ADMIN precisa de usuário QA provisionado. |
| 25 | Aplicável | QA 01/02 confirmaram isolamento de lista, CSV e PDF. |
| 26 | Aplicável | Renavam/chassi e dados de cliente só foram testados com fixtures sintéticas. |
| 27 | Aplicável | Hierarquia, navegação, estados e ações visuais conferidos por captura. |
| 28 | Aplicável | Campos e legibilidade do PDF extraído/renderizado avaliados; fidelidade à referência bloqueada. |
| 29 | Não aplicável | Sem formulários ou modal/drawer próprio; a tela usa apenas o shell compartilhado. |
| 30 | Aplicável | Estado vazio, loading/erro e downloads exercitados. |
| 31 | Aplicável | Desktop e viewport 390 × 844; tabela rolável no móvel. |
| 32 | Aplicável | Axe sem violações antes/depois e scroll focável por teclado. |
| 33 | Não aplicável | Não há SLO ou volume de referência aprovado para benchmark desta consulta. |
| 34 | Não aplicável | Nenhuma integração externa pertence ao relatório. |
| 35 | Aplicável | CSV e Jasper PDF reais foram validados quanto a conteúdo e tenant. |
| 36 | Aplicável | Playwright usou login real dos usuários QA DEV. |
| 37 | Aplicável | Cobertura direcionada e uma regressão final específica de 3 testes. |
| 38 | Aplicável | Dados sintéticos cobrem ano fallback, relações ausentes, fórmulas, vazio e dois tenants. |
| 39 | Aplicável | Defeito Axe foi corrigido e retestado; limites de execução registrados. |
| 40 | Aplicável | Screenshots, exports, PDF, contagens, Playwright e Surefire guardados localmente. |
| 41 | Aplicável | Matriz e checkpoint atualizados para retomar sem repetir o Grupo 16. |
| 42 | Aplicável | Commit `a7d679cd8e27fa062882bb94c547ec8021a28888` publicado em `neritech/master`; SHA remoto confirmado. |

## Grupo 17 — Histórico de veículos

**Parecer DEV: PARCIAL — 7 de 9 controles aprovados; 1 pendente de perfil QA e 1 bloqueado pela indisponibilidade da referência original.** Não declarar homologação integral do Grupo 17 nem do conjunto de relatórios.

**Escopo:** rota `/relatorios/historico-veiculos-relatorio`, API `/api/v1/relatorios/historico-veiculos` e `/pdf`. Relatório somente leitura, com filtro de O.S. autorizadas, opção de valores e produtivo, itens de serviço/peça e PDF Jasper. O CSV não faz parte desta tela. Não foram iniciados fluxos de criação/edição de O.S.; registros sintéticos foram inseridos diretamente no banco DEV pela fixture para isolar o comportamento do relatório.

### 1. Analisar

Retomada no checkpoint do Grupo 17; revisão da referência catalogada, rota, controller, query tenant-scoped, Jasper, componente, serviço e matriz. Critérios individuais limitados a regras, opções, PDF, tenant, autenticação, interface, acessibilidade, permissão e fidelidade visual.

### 2. Implementar e corrigir

Corrigida a consulta de veículos/clientes/marca/modelo/status para respeitar tenant; itens de O.S. legados sem `empresa_id` só são aceitos quando associados à O.S. do tenant. Considera O.S. finalizadas ou aprovadas pelo cliente e exclui canceladas; “Somente autorizadas” restringe às aprovadas. Valores e funcionário produtivo só são incluídos quando solicitados; produtivo exige comissão positiva. A UI invalida resultado anterior após mudança de opção e desabilita PDF sem consulta atual. Corrigidas chave de linha duplicada, acessibilidade/foco da tabela rolável e campo de empresa cortado no Jasper. Nenhuma migration ou alteração HML/PRD.

### 3. Testar e retestar

- PostgreSQL DEV `127.0.0.1:5434/nerisys`: `SELECT 1` aprovado; Flyway V1–V386 aplicado, sem migration pendente ou divergência de checksum.
- Backend e Angular iniciados pelo runner do relatório após health checks: 27 s e 58 s (85 s combinados); suite Playwright direcionada 4/4, sem falhas, skips ou flakiness, 31,6 s; runner completo 118 s.
- Playwright usou login real. Confirmou consulta e regras de O.S., opções de privacidade, estado vazio, erro 503 controlado, PDF e isolamento QA 01/QA 02. PDF QA 01 contém O.S. finalizada/aprovada e total 95; exclui aberta/cancelada. QA 02 contém somente seus marcadores. PDF A4 paisagem, uma página.
- JUnit Jasper: 3/3, sem falhas/erros/skips, 2,218 s. Uma execução anterior detectou texto de empresa recortado; o JRXML foi ajustado e o reteste passou.
- Fixture sintética: PostgreSQL confirmou QA 01=4 linhas elegíveis e QA 02=1, iguais a `counts.json`. Cleanup removeu os dados e confirmou zero resíduos.
- Regressão completa do sistema não executada: alterações e dependências desta etapa estão no relatório; regressão ampla fica para o marco final do módulo.

### 4. Validar

Evidências locais: `FrontEnd/playwright/artifacts/relatorio-historico-veiculos-17.png`, `-mobile.png`, `-pdf-render.png`, `-counts.json`, `-empresa-b.pdf` e `-pdf`; `FrontEnd/tests/10-relatorios/central-relatorios/historico-veiculos.spec.ts`; `backend/target/surefire-reports/com.neritech.saas.relatorios.RelatorioHistoricoVeiculosJasperTemplateTest.txt`. Artefatos gerados são locais e não versionados. Testes identificaram e corrigiram seletores ambíguos e uma dependência desnecessária de setup com a tela Clientes; o setup comum agora valida login/token/tenant, sem acoplar esta suite à homologação de Clientes.

### 5. Homologar

A matriz do Grupo 17 contém nove controles independentes: `REL-17-HISTORICO`, `REL-17-OPCOES`, `REL-17-PDF`, `REL-17-TENANT`, `REL-17-SEGURANCA`, `REL-17-INTERFACE` e `REL-17-ACESSIBILIDADE` **APROVADOS**; `REL-17-PERMISSAO` **PENDENTE** porque o seed disponível só tem usuários ADMIN e não exercita a autorização explícita nem a negação de perfil sem autoridade; `REL-17-FIDELIDADE` **BLOQUEADO** porque a referência PNG original consta no inventário por nome/hash/caminho externo, mas não está disponível no workspace para comparação. Screenshot/PDF produzido não substitui a referência ausente.

| Seção do catálogo (42) | Aplicabilidade/evidência neste relatório |
|---|---|
| 01 Identificação | Aplicável: Grupo 17, Histórico de veículos. |
| 02 Perfil profissional | Não aplicável: orientação do executor, sem critério de produto independente. |
| 03 Execução | Aplicável: execução DEV registrada. |
| 04 Ambiente | Aplicável: PostgreSQL, Flyway, Spring, Angular e Playwright DEV verificados. |
| 05 Engenharia reversa | Aplicável: regra, rota, controller e Jasper revisados. |
| 06 Inventário funcional | Aplicável: consulta, opções e PDF mapeados. |
| 07 Matriz | Aplicável: nove controles independentes e status registrados. |
| 08 Regras de negócio | Aplicável: elegibilidade de O.S., autorização, comissão e valores exercitados. |
| 09 Campos | Aplicável: veículo, cliente, O.S., itens e valores cobertos. |
| 10 Máscaras | Não aplicável: sem campo de documento/máscara editável na consulta. |
| 11 CRUD | Não aplicável: relatório somente leitura. |
| 12 Ações | Aplicável: visualizar e baixar PDF após consulta. |
| 13 Busca/filtros/tabelas | Aplicável: opções e linhas verificadas. |
| 14 Ciclo de vida | Aplicável: estados finalizada, aprovada, aberta e cancelada verificados. |
| 15 Fluxos relacionados | Aplicável: leitura de O.S., veículos, clientes e itens; sem mutação nesses módulos. |
| 16 Jornadas ponta a ponta | Não aplicável: criar/fechar O.S. é fluxo de outro módulo, fora do relatório. |
| 17 Impactos dependentes | Aplicável: regra tenant e setup Playwright compartilhado revisados. |
| 18 Integridade transacional | Não aplicável: sem gravação de negócio; fixture isolada e limpa. |
| 19 Validação backend | Aplicável: autenticação e respostas da API verificadas. |
| 20 APIs | Aplicável: endpoint JSON e PDF testados. |
| 21 PostgreSQL/Flyway | Aplicável: consulta e cleanup confirmados; sem migration. |
| 22 Arquitetura | Aplicável: controller, Angular e Jasper revisados. |
| 23 Segurança | Aplicável: anônimo negado e dados condicionais omitidos. |
| 24 Papéis/permissões | Aplicável, pendente: falta usuário QA não ADMIN. |
| 25 Multi-tenant | Aplicável: QA 01 e QA 02 isolados em API/PDF. |
| 26 LGPD/auditoria | Aplicável: dados opcionais sensíveis ocultos por padrão e quando desativados. |
| 27 UI/design | Aplicável: consulta, tabela, vazio e erro capturados. |
| 28 Tipografia | Aplicável parcialmente: PDF renderizado; comparação formal bloqueada sem referência. |
| 29 Formulários/modais | Não aplicável: sem formulário ou modal no componente. |
| 30 Estados/feedback | Aplicável: vazio, carregamento e falha controlada exercitados. |
| 31 Responsividade | Aplicável: viewport móvel 390px e varredura 320–1920px. |
| 32 Acessibilidade | Aplicável: Axe antes/depois, headings e scroll focável verificados. |
| 33 Performance | Não aplicável: sem SLA/volume definido para benchmark. |
| 34 Integrações externas | Não aplicável: sem integração externa. |
| 35 Relatórios/exportação/impressão | Aplicável: PDF Jasper real e conteúdo verificados; CSV não previsto. |
| 36 Playwright/autenticação real | Aplicável: login real e sessão autenticada exercitados. |
| 37 Seleção de testes | Aplicável: testes direcionados; regressão ampla no marco final. |
| 38 Dados sintéticos/casos negativos | Aplicável: fixtures isoladas, vazio, erro, estados e dois tenants. |
| 39 Correção/reteste | Aplicável: recorte Jasper e seletores/setup corrigidos e retestados. |
| 40 Evidências | Aplicável: imagens, PDF, contagens, Playwright e Surefire registrados localmente. |
| 41 Checkpoint | Aplicável: próximo grupo definido abaixo. |
| 42 Resultado/commit | Implementação `93f099454eca8b4aaee35fc8b2eae8d1565688f0` e checkpoint `b2f3a4b816887cee2726104508daa425e469acfe` publicados em `origin/neritech/master`; SHA remoto confirmado. |

Próximo grupo: **18 — Veículos sem movimentação**. Reutilizar ambiente e serviços DEV saudáveis, revisar referências/código existentes e analisar primeiro a semântica bloqueada da data, sem expandir para outros módulos.

## Grupo 18 — Veículos sem movimentação

**Parecer DEV: PARCIAL — 7 de 9 controles aprovados; 1 pendente de perfil QA e 1 bloqueado pela indisponibilidade das referências originais.** O Grupo 18 não está homologado integralmente.

**Escopo:** rota `/relatorios/veiculos-sem-movimentacao`, API `/api/v1/relatorios/veiculos-sem-movimentacao` e `/pdf`. Relatório somente leitura de veículos que não tiveram O.S. com situação/tipo selecionados dentro do período, com filtro de cliente inativo, cinco ordenações, tabela, CSV e PDF Jasper. Nenhum HML/PRD ou módulo externo foi alterado.

### 1. Analisar

Retomada do checkpoint/matriz existentes. As referências estão catalogadas, mas as duas PNGs e o PDF original não existem no workspace atual. A semântica foi comparada com o domínio: `ConsultaOrdemServicoService.DataReferencia.ENTRADA` define entrada como `coalesce(os.data_abertura, os.data_cadastro)`. O controller do relatório usava só `data_cadastro`, que é auditoria de criação; essa divergência não representava a data de entrada da O.S.

### 2. Implementar e corrigir

Alinhado filtro do período e coluna “Última entrada” a `coalesce(data_abertura,data_cadastro)`, preservando fallback para O.S. legadas sem `data_abertura`. Removido limite silencioso de 20.000 veículos que truncava a listagem sem aviso. Critérios editados agora invalidam resultado anterior e desabilitam CSV/PDF até nova consulta. CSV neutraliza valores que começam com caracteres de fórmula; PDF só habilita após consulta. Corrigidos ordem XML inválida dos bands Jasper, ausência da empresa no PDF e vazio, nested `<main>`, contraste dos textos auxiliares, região da tabela nomeada/focável e seletores Playwright ambíguos. Sem migration.

### 3. Testar e retestar

- PostgreSQL DEV `127.0.0.1:5434/nerisys`: `SELECT 1` e autenticação aprovados; Flyway com 31 migrations até V386, sem migration pendente ou checksum divergente.
- JUnit Jasper direcionado: 2/2, sem falha/erro/skip, 2,031 s de testes (runner 7 s); verifica PDF com linhas e vazio, empresa/período, conteúdo e data de última entrada.
- Playwright direcionado final: 4/4, sem falha/skip/flaky, 33,5 s; inclui setup com login real, critérios/data, estado vazio/erro, validação local, CSV, PDF, sessão QA 02, acessibilidade, foco da tabela e larguras 320–1920. Após o reforço de foco da tabela, o spec principal e setup passaram novamente 2/2 em 27,2 s.
- Startup/health DEV na última rodada: backend 29 s, Angular 56 s, health 1 s, total 85 s. A suíte usou PostgreSQL, backend e Angular DEV; nenhuma migration foi aplicada.
- Fixture QA isolada: os seis marcadores esperados da empresa QA 01 (`Q18A01`, `Q18A02`, `Q18A04`, `Q18A06`, `Q18A07`, `Q18A08`) e um marcador QA 02 (`Q18B02`) coincidem com o PostgreSQL. O PDF QA 01 possui oito linhas no total porque inclui dois veículos de QA preexistentes sem marcador REL-18; o runner compara separadamente os marcadores da fixture e não os confunde com dados sintéticos desta execução.
- O teste de fronteira distingue criação e entrada: O.S. criada no período, mas com `data_abertura` de 30 dias antes, não elimina o veículo; O.S. com entrada recente o elimina; `data_abertura` nula usa a data de cadastro como fallback. Situações aberta/autorizada/fechada, tipo, inativos e ordenações foram exercitados.
- PDF real A4 retrato, uma página; conteúdo, data e tenant validados. CSV UTF-8 com BOM; fórmula iniciada por `=` neutralizada. Cleanup do runner removeu a fixture e confirmou zero resíduos.
- Regressão global não executada: o marco atual foi o teste direcionado da tela e regressão ampla fica para o encerramento do módulo de relatórios.

### 4. Validar

Evidências locais não versionadas: `FrontEnd/playwright/artifacts/relatorio-veiculos-sem-movimentacao-18.png`, `-mobile.png`, `-pdf-render.png`, `-counts.json`, `-empresa-b.pdf`, `-pdf` e `-csv`; `FrontEnd/tests/10-relatorios/central-relatorios/veiculos-sem-movimentacao.spec.ts`; `backend/target/surefire-reports/com.neritech.saas.relatorios.RelatorioVeiculosSemMovimentacaoJasperTemplateTest.txt`. Runner: `scripts/dev/test-relatorio-veiculos-sem-movimentacao.sh`. Um run intermediário encontrou contraste baixo e seletor de menu ambíguo; ambos foram corrigidos e o teste final passou.

### 5. Homologar

A matriz contém nove controles independentes: `REL-18-PERIODO`, `REL-18-CRITERIOS`, `REL-18-EXPORTACAO`, `REL-18-TENANT`, `REL-18-SEGURANCA`, `REL-18-INTERFACE` e `REL-18-ACESSIBILIDADE` **APROVADOS**; `REL-18-PERMISSAO` **PENDENTE** (seed DEV disponível só fornece atores ADMIN, sem usuário para provar permissão explícita e negação 403); `REL-18-FIDELIDADE` **BLOQUEADO** (referências PNG/PDF catalogadas por hash/caminho, mas ausentes do workspace). Não declarar homologação integral.

| Seção do catálogo (42) | Aplicabilidade/evidência neste relatório |
|---|---|
| 01 Identificação | Aplicável: Grupo 18 — Veículos sem movimentação. |
| 02 Perfil profissional | Não aplicável: papel do executor não constitui critério de produto. |
| 03 Execução | Aplicável: ciclo de cinco etapas e tempos registrados. |
| 04 Ambiente | Aplicável: DEV, PG16, Spring, Angular e Playwright validados. |
| 05 Engenharia reversa | Aplicável: referência catalogada e semântica do domínio consultada. |
| 06 Inventário funcional | Aplicável: período, filtros, ordenação, inativos, tabela, CSV e PDF. |
| 07 Matriz | Aplicável: nove controles independentes com status/evidência. |
| 08 Regras de negócio | Aplicável: ausência de movimento, entrada e estado/tipo exercitados. |
| 09 Campos | Aplicável: período, empresa, situação, tipo, cliente e colunas testados. |
| 10 Máscaras | Não aplicável: sem campo de documento ou máscara. |
| 11 CRUD | Não aplicável: relatório somente leitura. |
| 12 Ações | Aplicável: visualizar, resetar, CSV e PDF. |
| 13 Busca/filtros/tabelas | Aplicável: filtros e cinco ordenações verificados. |
| 14 Ciclo de vida | Aplicável: estados aberta, autorizada e fechada comparados. |
| 15 Fluxos relacionados | Aplicável: O.S., veículo e cliente são lidos; não há mutação. |
| 16 Jornadas ponta a ponta | Não aplicável: criar/fechar O.S. é fluxo de outro módulo. |
| 17 Impactos dependentes | Aplicável: regra compartilhada de data ENTRADA consultada. |
| 18 Integridade transacional | Não aplicável à tela: sem escrita de negócio; fixture DEV transacional foi limpa. |
| 19 Validação backend | Aplicável: período, situações e tipos validados na API. |
| 20 APIs | Aplicável: consulta JSON e PDF exercitados com autenticação. |
| 21 PostgreSQL/Flyway | Aplicável: resultado confrontado com PG; sem migration. |
| 22 Arquitetura | Aplicável: controller SQL, Angular e Jasper revisados. |
| 23 Segurança | Aplicável: acesso anônimo negado; CSV protegido contra fórmula. |
| 24 Papéis/permissões | Aplicável, pendente: falta ator QA não ADMIN. |
| 25 Multi-tenant | Aplicável: sessão QA 01 e QA 02 isoladas em API/PDF. |
| 26 LGPD/auditoria | Aplicável: dados limitados à sessão; saída CSV neutraliza fórmulas. |
| 27 UI/design | Aplicável: estados e tabela capturados no DEV. |
| 28 Tipografia | Aplicável: Jasper renderizado; comparação com original bloqueada. |
| 29 Formulários/modais | Não aplicável: sem formulário/modal; filtros são controles inline. |
| 30 Estados/feedback | Aplicável: vazio, falha 503 e validação local testados. |
| 31 Responsividade | Aplicável: viewport móvel e sweep 320–1920, sem overflow de página. |
| 32 Acessibilidade | Aplicável: Axe sem violações, região de tabela nomeada e focável. |
| 33 Performance | Não aplicável: sem SLA/volume definidos para benchmark. |
| 34 Integrações externas | Não aplicável: nenhuma integração externa. |
| 35 Relatórios/exportação/impressão | Aplicável: CSV e PDFs real preenchido/vazio validados. |
| 36 Playwright/autenticação real | Aplicável: login QA real; chamada anônima negada. |
| 37 Seleção de testes | Aplicável: JUnit Jasper e Playwright direcionados; sem regressão global. |
| 38 Dados sintéticos/casos negativos | Aplicável: fronteiras de data, estados, vazio/erro, tenants e CSV fórmula. |
| 39 Correção/reteste | Aplicável: data, Jasper, contraste, landmark e seletores corrigidos e retestados. |
| 40 Evidências | Aplicável: screenshots, CSV/PDF, contagens, Surefire e runner preservados. |
| 41 Checkpoint | Aplicável: próximo grupo indicado abaixo. |
| 42 Resultado/commit | Implementação e testes no commit `80c0e66bef7fd40c528a52d44a4cb6ba6564a725`; checkpoint registra 7/9 aprovados. Publicação pendente. |

Próximo grupo: **19 — Funcionários**. Manter somente DEV, consultar as referências disponíveis, reutilizar serviços saudáveis e avançar pelos controles independentes.

## Grupo 19 — Funcionários

**Parecer DEV: PARCIAL — 9 de 12 controles aprovados; 1 pendente de perfil QA e 2 bloqueados por regra multiempresa não identificada e referência original indisponível. Não homologado integralmente.**

**Escopo:** `/relatorios/funcionarios`, `/api/v1/relatorios/funcionarios`, `/opcoes`, `/cidades` e `/pdf`. Somente DEV. Sem migration e sem alteração em HML/PRD.

### 1. Analisar

Reaproveitado o inventário/matriz do Grupo 19. As referências PNG/PDF estão registradas por nome/hash/caminho em `inventario.csv`, mas não estão no workspace para comparação direta. O cadastro mestre confirma `funcionarios.departamento_id` como departamento do colaborador e `cargos.area_id` como área do cargo; são relações diferentes. O filtro visual “Área” e o campo de resultado foram alinhados ao departamento do funcionário. A referência indica seleção de várias empresas, mas o TenantContext fornece uma empresa por sessão e não foi encontrada uma fonte de empresas autorizadas por usuário; esse controle continua bloqueado, sem ampliar permissões por inferência.

### 2. Implementar e corrigir

Corrigido filtro/coluna de área para usar `funcionarios.departamento_id`; opções de departamentos e cargos exibem somente registros ativos. Consultas deixam de enviar `areaId=undefined`/`cargoId=undefined`, que causavam HTTP 500, e removem o limite silencioso de 10.000 funcionários. API rejeita situação/gênero inválidos, IDs não positivos, salário negativo/faixa invertida e datas incompletas; salário nulo não é tratado como zero. Resultado antigo é invalidado ao alterar filtro. CSV neutraliza fórmulas; moeda da tabela e PDF usa `pt-BR`. Corrigidos landmark `<main>` aninhado, foco/rolagem por teclado, contraste auxiliar e rótulo de escopo para “Empresa da sessão”. PDF Jasper agora mostra empresa em conteúdo e vazio e aplica locale brasileiro.

### 3. Testar e retestar

- PostgreSQL DEV `127.0.0.1:5434/nerisys`, PostgreSQL 16.16, `SELECT 1`; Flyway 31 migrations até V386, sem pendências/checksum divergente. Nenhuma migration foi aplicada.
- JUnit Jasper direcionado: 2/2, sem falhas/erros/skips; cobre PDF preenchido e sem resultados, empresa, colunas, gênero e moeda.
- Playwright direcionado final: login QA real + integração 2/2; cenário principal 21,5 s, setup de autenticação 3,7 s e suíte 29 s. Sem falhas ou flakiness. Cobriu os cinco status (`ATIVO`, `INATIVO`, `AFASTADO`, `DEMITIDO`, `APOSENTADO`), os três gêneros, duas áreas, dois cargos, SP/RJ/PR com cidade dependente, salário zero/nulo/negativo/faixa invertida, aniversário anual e data completa, CSV/PDF, usuário anônimo negado, erro HTTP 400, tenant A/B, Axe e teclado.
- O runner reutilizou PostgreSQL, backend e Angular já saudáveis nesta rodada. Em execuções intermediárias houve um cenário com filtros combinados por engano e encerramento externo do backend; após isolar filtros e manter a sessão supervisora DEV viva, o mesmo fluxo concluiu sem reiniciar os serviços. A causa do SIGKILL não foi atribuída ao produto.
- Sweep responsivo 320, 375, 390, 768, 1024, 1280, 1440 e 1920 px; sem overflow de página. Playwright sem violações Axe nos estados inicial e com resultado.
- Fixture QA DEV: seis funcionários marcados na empresa 1 e um na empresa 2; cobre todos os status/gêneros e locais testados. A área do colaborador diverge deliberadamente da área do cargo. Playwright e PostgreSQL concordaram: `Q19_A_AFASTADO,Q19_A_APOSENTADO,Q19_A_DEZ,Q19_A_FORMULA,Q19_A_JAN,Q19_A_SEM_SALARIO` e `Q19_B_UNICO`. PDFs A/B confirmam dados do próprio tenant e exclusão do outro; CSV tem BOM UTF-8 e neutraliza `=1+1`; PDF A4 paisagem de uma página. O `trap` limpou 7 funcionários, 3 cargos e 4 departamentos; nenhum marcador Q19 residual.
- Fixture limpa no `trap`; runner confirmou zero funcionários, cargos e departamentos com marcadores Q19. Artefatos não versionados: `FrontEnd/playwright/artifacts/relatorio-funcionarios-19.png`, `-mobile.png`, `-pdf-render.png`, `-counts.json`, `-pdf`, `-empresa-b.pdf` e `-csv`.
- Regressão global do módulo não executada; fica para o marco de encerramento dos relatórios. O runner recebe `--skip-jasper` para retestes exclusivamente de UI quando o backend/template não mudou.

### 4. Validar

Matriz independente com 12 controles: nove **APROVADOS** (`REL-19-FUNCIONARIO`, `REL-19-LOCALIZACAO`, `REL-19-REMUNERACAO`, `REL-19-ANIVERSARIO`, `REL-19-EXPORTACAO`, `REL-19-TENANT`, `REL-19-SEGURANCA`, `REL-19-INTERFACE`, `REL-19-ACESSIBILIDADE`); `REL-19-PERMISSAO` **PENDENTE** (seed disponível só oferece ator ADMIN; falta perfil QA não ADMIN); `REL-19-EMPRESAS` **BLOQUEADO** (não há fonte confirmada de empresas autorizadas para seleção multiempresa); `REL-19-FIDELIDADE` **BLOQUEADO** (PNG/PDF original ausente). Aprovação por tela permanece parcial.

| Seção do catálogo (42) | Aplicabilidade/evidência do Grupo 19 |
|---|---|
| 01 Identificação | Aplicável: relatório Funcionários. |
| 02 Perfil profissional | Não aplicável: perfil do executor não é critério do produto. |
| 03 Execução | Aplicável: ciclo em cinco etapas e duração registrada. |
| 04 Ambiente | Aplicável: PostgreSQL DEV, Spring, Angular e Playwright validados. |
| 05 Engenharia reversa | Aplicável: entidades de RH comparadas; fontes visuais ausentes. |
| 06 Inventário funcional | Aplicável: filtros pessoais, área/cargo, cidade, salário, aniversário e exportação. |
| 07 Matriz | Aplicável: 12 controles com status e critérios independentes. |
| 08 Regras de negócio | Aplicável: status, gênero, departamento, cargo, faixa salarial e aniversário testados. |
| 09 Campos | Aplicável: todos os filtros e colunas de resultado exercitados. |
| 10 Máscaras | Não aplicável: tela não tem campo com máscara. |
| 11 CRUD | Não aplicável: relatório somente leitura. |
| 12 Ações | Aplicável: visualizar, resetar, CSV e PDF. |
| 13 Busca/filtros/tabelas | Aplicável: combinações de filtros e tabela conferidas. |
| 14 Ciclo de vida | Aplicável: filtros das cinco situações de funcionário verificados com registros DEV persistidos. |
| 15 Fluxos relacionados | Aplicável: dados lidos de funcionário, cargo, departamento e localização. |
| 16 Jornadas ponta a ponta | Não aplicável: cadastro/alteração de funcionário pertence a outra tela. |
| 17 Impactos dependentes | Aplicável: diferença entre departamento do funcionário e área do cargo exercitada. |
| 18 Integridade transacional | Não aplicável ao produto sem escrita; fixture QA transacional foi limpa. |
| 19 Validação backend | Aplicável: enumeração inválida, salário, intervalo e IDs validados. |
| 20 APIs | Aplicável: opções, cidades, consulta e PDF testados. |
| 21 PostgreSQL/Flyway | Aplicável: API comparada ao DEV; histórico e versão Flyway conferidos. |
| 22 Arquitetura | Aplicável: controller tenant-scoped, Angular e Jasper revisados. |
| 23 Segurança | Aplicável: anônimo negado e CSV com fórmula neutralizada. |
| 24 Papéis/permissões | Aplicável, pendente: falta ator não ADMIN. |
| 25 Multi-tenant | Aplicável: sessões A/B, consulta e PDF isolados; seletor multiempresa bloqueado. |
| 26 LGPD/auditoria | Aplicável: dados pessoais ficam no tenant autenticado; acesso explícito segue pendente. |
| 27 UI/design | Aplicável: screenshots DEV e moeda pt-BR. |
| 28 Tipografia | Aplicável: PDF renderizado; fidelidade comparativa bloqueada por fonte ausente. |
| 29 Formulários/modais | Não aplicável: sem modal ou formulário de gravação. |
| 30 Estados/feedback | Aplicável: vazio, erro, validação e consulta carregada cobertos. |
| 31 Responsividade | Aplicável: oito larguras entre 320 e 1920 px. |
| 32 Acessibilidade | Aplicável: Axe sem violações e tabela focável por teclado. |
| 33 Performance | Não aplicável: sem SLA/volume definido para benchmark. |
| 34 Integrações externas | Não aplicável: nenhuma integração externa. |
| 35 Relatórios/exportação/impressão | Aplicável: CSV e PDF reais, vazio e dois tenants conferidos. |
| 36 Playwright/autenticação real | Aplicável: login real QA ADMIN e acesso anônimo negado. |
| 37 Seleção de testes | Aplicável: Jasper e Playwright direcionados; regressão global fica para o marco final. |
| 38 Dados sintéticos/casos negativos | Aplicável: tenant cruzado, salário nulo/zero, aniversários, fórmula e opção inválida. |
| 39 Correção/reteste | Aplicável: área, parâmetros, estado de resultado, CSV, layout, contraste e locale corrigidos e retestados. |
| 40 Evidências | Aplicável: screenshots, CSV/PDF, contagens, relatório Surefire e runner preservados. |
| 41 Checkpoint | Aplicável: próximo controle é Grupo 20. |
| 42 Resultado/commit | Implementação e testes commitados em `b6060e9c`; publicar `neritech/master` e confirmar SHA remoto. |

### 5. Homologar

Commit incremental: `b6060e9c` (`test(relatorios): homologar funcionarios`). Publicação remota pendente de confirmação.

Checkpoint seguinte: **Grupo 20 — Comissão por movimentação**. Reutilizar DEV e as evidências de outros grupos sem alterar dados de produção. Arquivos implementados: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioFuncionariosController.java`, `backend/src/main/resources/reports/relatorio_funcionarios.jrxml`, `FrontEnd/src/app/routes/relatorios/relatorio-funcionarios/`, `FrontEnd/tests/10-relatorios/central-relatorios/funcionarios.spec.ts`, `qa-referencias/relatorio/fixtures/grupo19-{criar,limpar}.sql` e `scripts/dev/test-relatorio-funcionarios.sh`.

## Grupo 20 — Comissão por movimentação

**Parecer DEV: parcial, 8 de 14 controles aprovados; 4 bloqueados e 2 pendentes.** Os controles executáveis foram testados. A tela não está integralmente homologada enquanto faltarem regras/fonte para os modelos e itens bloqueados, um usuário QA não ADMIN, comparação visual às referências originais e um SLO/volume representativo para desempenho.

### 1. Analisar

- Escopo: rota `relatorios/comissao-movimentacao`; consulta de comissão de O.S., filtros, exportação CSV/PDF e isolamento/autorização. Sem CRUD, integrações remotas ou gravações de negócio.
- Branch: `neritech/master`. Checkpoint anterior: `c84e22c8` (Grupo 19). Não reiniciar grupos 1–19.
- DEV reutilizado: PostgreSQL `127.0.0.1:5434/nerisys`; Spring Boot `:8080`; Angular `:4200`; Flyway com 31 migrations até V386. Health checks responderam; nenhuma migration nova.
- Arquivos originais catalogados para 20/20.1/20.2 e PDF referenciam caminho Windows fora do workspace. Não foi possível comparação de fidelidade.
- Fonte confirmada: `itens_os_servicos.comissao_valor` e `comissao_percentual`. Modelos vendedor/orçamentista, peça pintada, peças, peças fornecidas, terceiros, venda direta, O.S. particular e grupos sem fonte/regra comprovada. A API/UI bloqueia as opções sem inferir cálculo.

### Aplicabilidade das 42 seções do catálogo

| Seção | Status | Justificativa deste alvo |
|---|---|---|
| 01 | Aplicável | Identificar a rota e retomar o checkpoint do relatório. |
| 02 | Não aplicável | Composição de papéis profissionais não define critério de aceitação da tela. |
| 03 | Aplicável | Escopo, autonomia, limite de tentativas e continuidade. |
| 04 | Aplicável | Reutilizar/validar DEV e health checks. |
| 05 | Aplicável | Inspecionar referência, tela, API, controller e schema. |
| 06 | Aplicável | Inventariar controles e dados exibidos/exportados. |
| 07 | Aplicável | Atualizar controles individuais na matriz. |
| 08 | Aplicável | Confirmar origem e regra dos valores de comissão automotiva. |
| 09 | Aplicável | Datas, seleções, estados e validações dos filtros da tela. |
| 10 | Não aplicável | Não há CPF/CNPJ, telefone ou máscara documental no formulário deste relatório. |
| 11 | Não aplicável | A tela é de consulta e exportação, sem operações CRUD. |
| 12 | Aplicável | Visualizar, resetar, CSV e PDF. |
| 13 | Aplicável | Filtros e resultado da consulta. |
| 14 | Aplicável | Situações da O.S. e exclusão de canceladas. |
| 15 | Não aplicável | Não há fluxo que crie/atualize registros de módulos relacionados; O.S. é apenas fonte consultada. |
| 16 | Aplicável | Jornada autenticada de filtros, consulta, detalhamento e exportação. |
| 17 | Não aplicável | Consulta somente leitura, sem efeitos downstream. |
| 18 | Aplicável | Fixture controlada, comparação com persistência e limpeza sem resíduos. |
| 19 | Aplicável | Controller, validação e agregação Java. |
| 20 | Aplicável | Rotas de opções, consulta, CSV/PDF, validação e acesso real. |
| 21 | Aplicável | Conferência PostgreSQL e Flyway; sem alteração de schema. |
| 22 | Aplicável | Revisão de segurança de consulta, escopo tenant e limite sem truncamento. |
| 23 | Aplicável | Autenticação, permissão e proteção contra exportação de fórmula. |
| 24 | Aplicável | Acesso ADMIN/authority; teste do ramo não ADMIN permanece pendente. |
| 25 | Aplicável | TenantContext e teste multiempresa A/B. |
| 26 | Aplicável | Relatório expõe somente nome do cliente/funcionário e placa necessários; acesso e empresa testados; sem persistência nova. |
| 27 | Aplicável | Estados, hierarquia e uso do Design System. |
| 28 | Aplicável | Formatação visível pt-BR para data e valores. |
| 29 | Não aplicável | A rota não usa modal, drawer ou formulário de gravação. |
| 30 | Aplicável | Estados sem consulta, carregando, erro e vazio; ações condicionadas a resultado. |
| 31 | Aplicável | Layout avaliado em desktop e viewport de 390 px. |
| 32 | Aplicável | Axe, labels e operação de situação por teclado. |
| 33 | Aplicável | Existe limite de 20 mil; benchmark representativo/SLO ainda pendente. |
| 34 | Não aplicável | Não há integração externa no fluxo do relatório. |
| 35 | Aplicável | Jasper PDF e CSV, conteúdo, neutralização e renderização. |
| 36 | Aplicável | Playwright com autenticação real DEV. |
| 37 | Aplicável | Testes direcionados; nenhuma regressão global desnecessária nesta etapa. |
| 38 | Aplicável | Fixtures QA, valores limítrofes, tenant B e fórmula CSV. |
| 39 | Aplicável | Defeitos corrigidos e retestados; execução limitada ao escopo. |
| 40 | Aplicável | Screenshots, contagens, CSV/PDF, relatório Playwright e Surefire. |
| 41 | Aplicável | Matriz e checkpoint independentes, status retomável. |
| 42 | Aplicável | Commit e publicação incremental pendentes deste checkpoint. |

### 2. Implementar e corrigir

- Controller reescrito com TenantContext, permissão ADMIN/authority, validação de período máximo de 12 meses, filtros de referência/situação/tipo/funcionário e fonte limitada a comissão persistida de serviço.
- Junções de O.S. e funcionário tenant-scoped; canceladas excluídas; agregação decimal por O.S./funcionário; retorno explícito acima de 20 mil linhas, sem truncamento silencioso.
- Jasper corrigido para a ordem de elementos aceita pelo schema, branch vazio com empresa/período, descrição e identificadores legíveis, locale pt-BR e valores monetários/percentuais consistentes.
- UI desabilita opções sem regra confirmada, invalida resultado ao mudar filtro, protege CSV contra fórmula e agora usa PrimeNG DatePicker `dd/mm/yy` com digitação acessível e conversão de datas locais.
- Ajustado contraste de ajuda em seleção após Axe. Sem migrations.

### 3. Testar e retestar

- JUnit Jasper direcionado: 2/2; Surefire 2,451 s. Cobriu relatório preenchido e vazio. Código Java/Jasper permaneceu inalterado após essa execução.
- Angular DEV compilou as alterações do datepicker em 9,681 s incrementalmente; bundle watch completou sem erro. Não foi repetida build global.
- Playwright direcionado completo: 3/3 em 34 s (inclui setup de autenticação). Abrange estados/filtros/datas, entrada pt-BR, erro de intervalo, agrupamento, CSV/PDF, Axe inicial/resultado/vazio, teclado, viewport mobile, modo/item/particular recusados e isolamento A/B com parâmetro adulterado.
- PostgreSQL DEV: fixture 5 status, 5 O.S. e 6 itens criada/verificada; resultado esperado de empresa A comparado: 2 itens, quantidade 3, base 250, comissão 30, percentual 12%. Fixture removida pelo trap; marcador residual = 0.
- PDF: `pdftotext`, `pdfinfo` e Poppler render confirmaram empresa, O.S., fórmula como texto neutralizado, veículo, quantidades/percentuais pt-BR, valores R$ e ramo vazio. Evidências renderizadas foram examinadas visualmente.
- Flyway: 31 migrations até V386; nenhuma pendente. Health PostgreSQL/API/Angular verde.
- Diagnóstico de retestes: primeira tentativa após datepicker serviu bundle antigo durante rebuild; aguardada compilação incremental. Em seguida Playwright `fill()` não disparava o caminho de teclado do PrimeNG; teste alterado para digitação real e validado isoladamente 2/2, depois suíte completa 3/3. Não houve alteração nos critérios.

### 4. Validar

- Integridade DEV/API/PostgreSQL conciliada e fixtures removidas.
- Axe sem violações nas três condições testadas; teclado e screenshot 390 px revisados.
- Evidências atualizadas em `FrontEnd/playwright/artifacts/relatorio-comissao-movimentacao-20*`; Surefire em `backend/target/surefire-reports/` (artefato local gerado, não versionar).
- Resultados independentes em `matriz-requisitos.csv`: 8 APROVADOS; 4 BLOQUEADOS (modelos, origens de comissão, particular/grupo, fidelidade sem origem visual); 2 PENDENTES (perfil não ADMIN e benchmark/SLO). Nenhum NÃO APLICÁVEL no denominador.

### 5. Homologar

- Parecer do Grupo 20: **PARCIAL em DEV**; não declarar homologação integral.
- Arquivos próprios: controller, JRXML, componente Angular/SCSS/HTML, spec Playwright, JUnit Jasper, fixtures SQL e runner DEV; toolbar compartilhada `relatorio-curva-abc.html` deve ser stageada apenas no trecho do Grupo 20, preservando diffs alheios.
- Evidências de resultado: `relatorio-comissao-movimentacao-20.png`, `-mobile.png`, `-counts.json`, `.csv`, `.pdf`, `-vazio.pdf`, `-pdf-render.png`, `-vazio-pdf-render.png`.
- Duração observada nesta rodada: health/DEV <2 s; fixture 1 s; Playwright 34 s; compilação incremental Angular 9,681 s; JUnit Jasper 2,451 s da execução direcionada prévia. O backend compilado foi reutilizado, sem rebuild redundante.
- Grupo 21 — Comissão por financeiro foi retomado, testado e registrado abaixo. Próximo controle: **Grupo 22 — Comissão por funcionário**; reutilizar DEV e não repetir grupos concluídos.
## Grupo 21 — Comissão por financeiro

**Parecer DEV: PARCIAL — 13/19 controles aprovados; 4 bloqueados e 2 pendentes.** Todos os controles independentes executáveis foram avaliados. Não declarar homologação integral até decisão sobre ambiguidade de múltiplos títulos, vínculo de recebimento, fórmula de dedução, perfil não ADMIN, SLO de desempenho e acesso às referências originais.

### 1. Analisar

- Escopo: rota `relatorios/comissao-financeiro`, opções, filtros, consulta, CSV, PDF Jasper, regras financeiras, autenticação e isolamento. Relatório read-only; sem migration, CRUD, integrações externas ou mutação de dados de negócio.
- Branch `neritech/master`; base publicada antes deste lote: `0eb9149f69f10a15bced447efd46ef343fb82589` (Grupo 20). Grupo 21 foi retomado sem repetir a homologação do Grupo 20.
- DEV reutilizado: PostgreSQL 16.16 em `127.0.0.1:5434/nerisys`, Spring Boot `:8080`, Angular `:4200`, Flyway com 31 migrations até V386; health checks verdes. Nenhum schema ou dado preexistente foi recriado.
- As referências PNG/PDF constam do inventário, mas os originais apontam para caminho Windows indisponível neste workspace. As capturas e o PDF atuais foram revisados; não são substitutos de comparação direta com a referência.
- A fonte de comissão é `fin_comissoes_funcionarios`; faturas e títulos vêm de `fin_faturas` e `fin_contas_receber`. Não há vínculo inequívoco comissão→pagamento, nem uma regra para escolher datas quando há mais de um título com datas distintas, nem campo/fórmula de dedução confirmados.

### Aplicabilidade do catálogo de 42 seções

| Seção | Decisão | Justificativa para este relatório |
|---|---|---|
| 01 | Aplicável | Identifica rota, alvo, tenant e checkpoint do Grupo 21. |
| 02 | Não aplicável | Composição de papéis do executor não é critério independente do produto. |
| 03 | Aplicável | Continuidade, preservação das alterações e escopo delimitado. |
| 04 | Aplicável | PostgreSQL, Spring, Angular e health checks DEV foram reutilizados e verificados. |
| 05 | Aplicável | Controller, componente, Jasper, referências catalogadas e schema foram examinados. |
| 06 | Aplicável | Filtros, dados exibidos, CSV, PDF, estados e opções foram inventariados. |
| 07 | Aplicável | Dezenove controles independentes foram atualizados na matriz. |
| 08 | Aplicável | Datas financeiras, situação e comissão persistida foram verificadas; regras ausentes ficaram bloqueadas. |
| 09 | Aplicável | Datas, identificadores, situação, percentual e mensagens de validação testados. |
| 10 | Não aplicável | Não há campos de documento pessoal com máscara; o filtro é tipo de documento financeiro. |
| 11 | Não aplicável | Tela somente consulta e exporta; não cria/edita/exclui registros. |
| 12 | Aplicável | Consulta, reset, CSV e PDF verificados. |
| 13 | Aplicável | Filtros por período, funcionário, tipo de documento e situação exercitados. |
| 14 | Aplicável | Situações EM ABERTO/LIQUIDADO são derivadas da coluna persistida `paga`. |
| 15 | Aplicável | A leitura depende diretamente de faturas, títulos, documentos e O.S. relacionados. |
| 16 | Aplicável | Jornada autenticada de filtrar, consultar e exportar foi percorrida no Playwright. |
| 17 | Não aplicável | A tela não altera nem dispara efeitos downstream em outros módulos. |
| 18 | Aplicável | Fixtures PostgreSQL foram reconciliadas e limpas; resíduo QA21 igual a zero. |
| 19 | Aplicável | Controller e validações Spring foram corrigidos e exercitados. |
| 20 | Aplicável | API de opções, consulta, PDF, autenticação e erros HTTP foram testados. |
| 21 | Aplicável | PostgreSQL DEV e Flyway V386 validados; sem mudança de schema. |
| 22 | Aplicável | Segurança da consulta, limite de 20.000, joins e tenant foram revisados. |
| 23 | Aplicável | Login real, negação anônima e neutralização de fórmula no CSV foram verificados. |
| 24 | Aplicável | ADMIN foi testado; o perfil não ADMIN permanece pendente por falta de ator QA. |
| 25 | Aplicável | Isolamento entre empresa A/B, inclusive `empresaId` adulterado, foi testado. |
| 26 | Aplicável | Dados pessoais, dados financeiros e minimização das colunas exportadas foram avaliados. |
| 27 | Aplicável | Hierarquia, rótulos, estados e interação do formulário/resultado foram avaliados. |
| 28 | Aplicável | Datas, moeda, percentual, cabeçalho e valores do PDF em pt-BR foram conferidos. |
| 29 | Não aplicável | Não há modal, drawer ou formulário de gravação nesta rota. |
| 30 | Aplicável | Estados inicial, erro de validação, vazio e resultado foram exercitados. |
| 31 | Aplicável | Oito larguras de 320 a 1920 px foram testadas sem overflow horizontal da página. |
| 32 | Aplicável | Axe e foco/teclado na região rolável foram verificados. |
| 33 | Aplicável | O limite e a recusa de 20.001 linhas foram medidos; SLO oficial segue pendente. |
| 34 | Não aplicável | Nenhuma integração externa é dependência do relatório. |
| 35 | Aplicável | CSV e PDFs preenchido/vazio foram gerados, extraídos e renderizados. |
| 36 | Aplicável | Playwright usou autenticação real dos usuários QA no DEV. |
| 37 | Aplicável | Testes direcionados de frontend/API/Jasper foram executados; sem regressão global sem justificativa. |
| 38 | Aplicável | Fixtures cobrem estados, tipos de documento, múltiplos títulos, fórmula e limite. |
| 39 | Aplicável | Defeitos encontrados foram corrigidos e retestados dentro do limite por causa raiz. |
| 40 | Aplicável | Capturas, CSV, PDFs, contagens e relatórios de teste foram preservados localmente. |
| 41 | Aplicável | Matriz e checkpoint permitem retomar diretamente os bloqueios/pendências. |
| 42 | Aplicável | Lote incremental publicado em `neritech/master`, commit `33a4b514f5734052922211b34cd7d788d44486a3`; SHA remoto confirmado. |

### 2. Implementar e corrigir

- Backend: corrigido alias de datas na query; O.S. agora resolve por comissão ou fatura; tenant scope e autorização ADMIN/authority mantidos. Datas/IDs inválidos viram HTTP 400; valida limite de período de 12 meses, situação, referência e identificadores; acima de 20.000 linhas retorna 400 explícito.
- Regras sem fonte não são inferidas: datas conflitantes de múltiplos títulos recebem mensagem explícita; RECEBIMENTO e dedução são recusados pela API e explicados/desabilitados na UI. Permanecem bloqueados até definição funcional.
- Angular: DatePicker pt-BR, resultados invalidados quando filtros mudam, situação obrigatória, CSV com BOM e neutralização de fórmulas, links de blob revogados após uso e área de tabela acessível por teclado. A dedução nula não é enviada como texto.
- Jasper: template A4 paisagem com cabeçalho de empresa/período, dados, moeda/percentual pt-BR e estado vazio; período explicitamente renderizado e elemento atualizado para `textAdjust="StretchHeight"`.
- Adicionados testes JUnit Jasper, spec Playwright, fixtures SQL DEV e runner. Helper `dev_wait_angular_sources` compartilhado evita executar Playwright com bundle Angular anterior às fontes alteradas; também foi aplicado ao runner do Grupo 20.

### 3. Testar e retestar

- PostgreSQL DEV 16.16, `SELECT 1`, integridade e Flyway V386: aprovados; sem migration nova. Backend e Angular saudáveis; serviços DEV reutilizados. Inicialização persistente do backend após a compilação: 27 s.
- JUnit `RelatorioComissaoFinanceiroJasperTemplateTest`: **2/2 aprovados**, 2,145 s; PDF preenchido e vazio. O runner reutilizou jar e evidência JUnit válidos, sem recompilar/repetir essa etapa.
- Playwright direcionado: **3/3 aprovados**, 0 falhas, 41,2 s. Login real, anônimo, filtros/atalhos, datas pt-BR, situação, funcionário/documento, regras inválidas, CSV, PDFs, Axe inicial/preenchido/vazio, teclado, oito larguras, tenant A/B e parâmetro de empresa adulterado.
- Fixtures DEV: 2 tipos de documento, 4 faturas, 5 títulos e 20.004 comissões QA criados; API/PostgreSQL reconciliados. O caso de volume isolado comprovou a recusa de 20.001 linhas em **449 ms**. Fixture apagada e conferência final confirmou zero resíduos QA21.
- PDF via `pdfinfo`, `pdftotext` e render Poppler: empresa, período, valores/linhas, O.S. e mensagem de estado vazio conferidos. CSV conferido quanto a BOM, cabeçalhos, conteúdo e neutralização.
- Angular: compilação das fontes alteradas concluída anteriormente; no runner final o bundle já estava atual e não houve recompilação (0 s). O runner aguardou compilação somente se fontes mais novas fossem detectadas.
- Nenhuma suíte total do sistema foi executada: as alterações estão restritas ao relatório e cobertura dirigida passou; a regressão do módulo fica reservada ao marco final.

### 4. Validar

- Matriz `matriz-requisitos.csv`: **13 APROVADOS**, **4 BLOQUEADOS**, **2 PENDENTES**, 19 controles aplicáveis e nenhum `REPROVADO`/`NÃO APLICÁVEL` artificialmente introduzido. Os 4 bloqueios são múltiplos títulos ambíguos, recebimento sem vínculo, dedução sem campo/fórmula e referência original indisponível. Pendências: perfil não ADMIN e SLO aprovado.
- Evidências DEV locais: `FrontEnd/playwright/artifacts/relatorio-comissao-financeiro-21.png`, `-21-mobile.png`, `-21-counts.json`, `.csv`, `.pdf`, `-21-vazio.pdf`, `-21-pdf-render.png`, `-21-vazio-pdf-render.png`; spec `FrontEnd/tests/10-relatorios/central-relatorios/comissao-financeiro.spec.ts`; fixture `qa-referencias/relatorio/fixtures/grupo21-{criar,limpar}.sql`; Surefire em `backend/target/surefire-reports/`. Capturas/PDFs são evidências locais, sem sessão ou segredo.
- A referência visual direta permanece bloqueada pelo arquivo original ausente do workspace; as evidências atuais não foram usadas para declarar fidelidade.

### 5. Homologar e continuar

- Parecer: **PARCIAL em DEV**, não HML/PRD. Não há aprovações inventadas: os bloqueios e pendências permanecem explícitos apesar dos testes aprovados.
- Grupo 21 foi concluído neste lote e a próxima etapa contínua é **Grupo 22 — Comissão por funcionário**. Reutilizar serviços, matriz e fixtures, analisar os controles ainda pendentes sem repetir Grupo 21.
- Alterações do Grupo 21 publicadas em `origin/neritech/master`, commit `33a4b514f5734052922211b34cd7d788d44486a3`; `git ls-remote` confirmou o mesmo SHA. Próximo controle independente: Grupo 22 — Comissão por funcionário.

## Grupo 22 — Comissão por funcionário

**Parecer DEV: PARCIAL — 11/17 APROVADOS, 1 REPROVADO, 3 PENDENTES e 2 BLOQUEADOS.** Os controles independentes executáveis foram concluídos. Não declarar homologação integral: o cabeçalho de empresa/período não é renderizado pelo Jasper; seleção multiempresa e comparação às referências originais seguem bloqueadas.

### 1. Analisar

- Escopo: rota `relatorios/comissao-funcionario`, opções de funcionário, período de pagamento, filtros, consulta somente leitura, CSV, PDF, autenticação e isolamento. Sem CRUD, integrações externas ou alteração de schema.
- Branch `neritech/master`; base anterior publicada: `9b8b784ab385f8d1f44793f1d3b1a1148d8cc308` (Grupo 21). Grupo 22 retomado do checkpoint sem repetir os grupos anteriores.
- DEV reutilizado: PostgreSQL 16.16 `127.0.0.1:5434/nerisys`, Spring Boot `:8080`, Angular `:4200`; 31 migrations Flyway aplicadas até V386. Health checks finais passaram. Sem HML/PRD.
- Fonte: `fin_comissoes_funcionarios`; campos de pagamento, funcionário e valores conciliados com `ordens_servico`, `veiculos` e `cliente`, sempre com `empresa_id`. Sem migration.
- A tela e a API usam a empresa da sessão. O catálogo visual sugere seleção de várias empresas, mas não foi localizada uma regra/fonte de autorização multiempresa. Referências PNG/PDF inventariadas apontam para caminho Windows fora do workspace, impedindo comparação visual direta.

### Aplicabilidade do catálogo de 42 seções

| Seção | Decisão | Justificativa neste relatório |
|---|---|---|
| 01 | Aplicável | Rota, alvo, tenant e checkpoint do Grupo 22 identificados. |
| 02 | Não aplicável | Composição do executor não cria critério de aceitação do produto. |
| 03 | Aplicável | Continuidade, preservação de alterações e escopo delimitado. |
| 04 | Aplicável | PostgreSQL, backend, Angular e health checks DEV reutilizados/verificados. |
| 05 | Aplicável | Controller, componente, template Jasper, schema e dependências examinados. |
| 06 | Aplicável | Campos, opções, filtros, estados e ações de exportação inventariados. |
| 07 | Aplicável | Dezesseis controles objetivos registrados com status independente. |
| 08 | Aplicável | Data de pagamento, `paga`, valores persistidos e tenant verificados. |
| 09 | Aplicável | Datas, funcionário, limites de texto e limite de linhas validados. |
| 10 | Não aplicável | Não há campos de documentos pessoais nem máscara de entrada. |
| 11 | Não aplicável | A tela é somente consulta/exportação; não grava dados de negócio. |
| 12 | Aplicável | Consultar, resetar, filtrar, baixar CSV/PDF e estados vazio/resultado exercitados. |
| 13 | Aplicável | Período, funcionário, O.S., placa e cliente são filtros da rota. |
| 14 | Aplicável | Regra de comissão paga usa `paga=true` e `data_pagamento`. |
| 15 | Aplicável | Junções com funcionário, O.S., veículo e cliente são dependências reais. |
| 16 | Aplicável | Jornada de login real, consulta e exportação percorrida no Playwright. |
| 17 | Não aplicável | A rota não altera registros nem dispara efeitos downstream. |
| 18 | Aplicável | Fixtures foram persistidas no PostgreSQL DEV e removidas; resíduo final zero. |
| 19 | Aplicável | Validações e limite do controller exercitados por API real. |
| 20 | Aplicável | Opções, consulta, PDF, autenticação e respostas HTTP testados. |
| 21 | Aplicável | PostgreSQL/Flyway validados; nenhuma alteração de schema. |
| 22 | Aplicável | Tenant scope, filtro de linha e máximo de 20.000 revisados/testados. |
| 23 | Aplicável | Negação anônima, sessão real e neutralização de fórmula CSV testadas. |
| 24 | Aplicável | ADMIN autenticado testado; ator não ADMIN indisponível, controle pendente. |
| 25 | Aplicável | Empresa A/B e adulteração de `empresaId` testadas com cabeçalho legítimo. |
| 26 | Aplicável | Exposição de dados de funcionário/cliente e dados financeiros avaliada. |
| 27 | Aplicável | Rótulos, ações, estados, navegação e hierarquia da tela avaliados. |
| 28 | Aplicável | Datas/moedas pt-BR verificadas; cabeçalho Jasper falha e está reprovado. |
| 29 | Não aplicável | Não existem modal, drawer ou formulário de gravação nesta rota. |
| 30 | Aplicável | Estados inicial, resultado, erro de validação e vazio exercitados. |
| 31 | Aplicável | Oito larguras de 320 a 1920 px verificadas sem overflow horizontal. |
| 32 | Aplicável | Axe sem violações inicial/resultado/vazio; região da tabela focável por teclado. |
| 33 | Aplicável | Limite e latência medidos; falta SLO/baseline aprovado. |
| 34 | Não aplicável | Nenhuma integração externa é dependência da consulta. |
| 35 | Aplicável | CSV e PDFs preenchido/vazio gerados, extraídos e renderizados. |
| 36 | Aplicável | Playwright autenticou usuário QA real no DEV. |
| 37 | Aplicável | Playwright e JUnit Jasper direcionados; sem regressão global fora do marco. |
| 38 | Aplicável | Fixture cobre pago/não pago, fora do período, A/B e 20.001 linhas. |
| 39 | Aplicável | Defeitos independentes de acessibilidade/localidade foram corrigidos e retestados; Jasper limitado a três tentativas. |
| 40 | Aplicável | Capturas, CSV, PDFs, contagens e relatórios preservados localmente sem versionar sessão/segredos. |
| 41 | Aplicável | Matriz/checkpoint deixam explícitos reprovação, pendências e bloqueios para retomada. |
| 42 | Aplicável | Commit incremental/publicação deste checkpoint é o próximo marco. |

### 2. Implementar e corrigir

- Backend: consulta limitada ao tenant autenticado; pagamento confirmado; período máximo de 12 meses; IDs inválidos e filtros acima de 120 caracteres retornam HTTP 400; lê `MAX_LINHAS+1` e recusa excedente em vez de truncar. Junções permanecem tenant-scoped. `funcionarioChave` agrupa pelo ID, não apenas pelo nome.
- Angular: invalida resultado após mudança de filtro; neutraliza fórmulas no CSV e usa BOM; apresenta empresa da sessão; valores monetários desta tela usam `pt-BR`. Contraste dos campos de data explícito e sem `<main>`/banner duplicados.
- Jasper: linhas, O.S., funcionário, subtotal e total em moeda pt-BR funcionam. A inclusão de `EMPRESA` e `PERIODO` nos campos de título/estado vazio foi tentada por três abordagens, mas ambos continuam vazios na saída. O controle foi mantido reprovado; nenhuma quarta tentativa será iniciada neste ciclo.
- Foram adicionados spec Playwright, testes JUnit Jasper, fixtures SQL delimitadas por `QA22_` e runner DEV. O runner registra falha Jasper, continua testes independentes e termina com status não zero enquanto houver reprovação.

### 3. Testar e retestar

- Build Angular de desenvolvimento: concluído, geração de bundle em 55,4 s; compilação incremental após correções em 8,5 s. A sessão Angular DEV antiga servia compilação stale; foi reiniciada como processo DEV gerenciado e mantida para testes.
- PostgreSQL `SELECT 1`, role/schema, 31 migrations Flyway até V386 e readiness do backend/Angular: aprovados. Backend DEV atualizado; nenhum serviço HML/PRD tocado.
- Playwright direcionado: **3/3 aprovados**, incluindo setup de autenticação real, consulta, combinação de filtros, três filtros textuais com sentinelas sem resultado, CSV, PDF preenchido/vazio, Axe, teclado, oito viewports, sessão B e manipulação de `empresaId`. A lista QA A possui apenas um funcionário; a exclusão por funcionário diferente não pôde ser distinguida e permanece pendente (`filtroFuncionarioValidado=false`).
- API/PostgreSQL: duas linhas pagas de abril somam R$ 92,50 e conferem base, percentual, comissão, desconto e `valor_pago`; linha não paga e linha fora do período foram excluídas. Empresa B retornou apenas a própria linha. 20.001 linhas foram recusadas com HTTP 400 em **518 ms** nesta medição.
- PDF: um arquivo preenchido e um vazio, ambos com uma página. `pdftotext`/render confirmam O.S., funcionário, linhas, valores, subtotal R$ 92,50, total R$ 92,50 e mensagem vazia; empresa e período não aparecem em nenhum dos dois. JUnit Jasper: **0/2 aprovados**, as duas falhas são somente asserções para esse cabeçalho; os demais campos/subtotais aparecem no texto extraído.
- CSV: download real verificado com BOM e fórmula iniciada por `=` neutralizada com apóstrofo. Acessibilidade: Axe sem violações nos três estados; oito larguras sem overflow. Fixture criou 20.006 comissões QA e a limpeza confirmou **zero resíduos**.

### 4. Validar

| ID | Critério | Status | Evidência/observação |
|---|---|---|---|
| REL-22-AUTENTICACAO | Anônimo negado; ADMIN real autorizado | APROVADO | Playwright + setup real; 3/3 |
| REL-22-PAGAMENTO-PERIODO | Pagas dentro do período, sem não pagas/fora do período | APROVADO | API + fixture PostgreSQL; 2 linhas, total R$ 92,50 |
| REL-22-MULTIEMPRESA | Seleção de várias empresas autorizadas | BLOQUEADO | Não há fonte/regra de autorização multiempresa |
| REL-22-TENANT | Tenant B não acessa linhas A, mesmo com `empresaId=1` | APROVADO | Playwright A/B com `X-Tenant-Id` da sessão |
| REL-22-FILTRO-FUNCIONARIO | Restringir por funcionário diferente | PENDENTE | Só há um funcionário disponível para contrastar na QA A |
| REL-22-FILTROS-TEXTO | O.S., placa e cliente restringem resultados | APROVADO | Sentinelas para os três campos retornaram zero linhas |
| REL-22-PERSISTENCIA | Campos financeiros correspondem ao PostgreSQL | APROVADO | Playwright verificou base/comissão/desconto/valor pago e total |
| REL-22-AGRUPAMENTO | Agrupar por identidade e exibir subtotal/total | APROVADO | PDF extraído: funcionário, subtotal e total em pt-BR |
| REL-22-CSV | CSV atual, BOM e neutralização de fórmula | APROVADO | Download real verificado no Playwright |
| REL-22-PDF-EXPORTACAO | PDF preenchido e vazio íntegros com linhas/mensagem | APROVADO | `pdfinfo`, `pdftotext`, Playwright e render; 1 página cada |
| REL-22-PDF-CABECALHO | Imprimir empresa e período no PDF | REPROVADO | JUnit 0/2; texto extraído não contém nenhum dos dois campos |
| REL-22-LIMITE | Recusar 20.001 sem truncamento | APROVADO | HTTP 400, 518 ms; limite operacional comprovado |
| REL-22-SLO | Classificar performance contra SLO aprovado | PENDENTE | Medição disponível; SLO/baseline não aprovado |
| REL-22-VALIDACAO | Período/ID/filtro inválidos retornam 400 | APROVADO | Quatro casos direcionados da API |
| REL-22-A11Y-RESPONSIVO | Axe, teclado e larguras de 320–1920 px | APROVADO | Axe 0 violações; 8 viewports |
| REL-22-PERMISSAO | Validar perfil autenticado não ADMIN | PENDENTE | Nenhum ator QA não ADMIN disponível |
| REL-22-FIDELIDADE | Comparar com imagens e PDF aprovados | BLOQUEADO | Originais fora do workspace, caminho Windows |

- Parecer: **PARCIAL em DEV**, nunca HML/PRD. A reprovação do PDF impede homologação integral mesmo com Playwright aprovado.
- Evidências locais: `FrontEnd/playwright/artifacts/relatorio-comissao-funcionario-22.png`, `-22-mobile.png`, `-22-counts.json`, `-22-performance.json`, `.csv`, `.pdf`, `-22-vazio.pdf`, `-22-pdf-render.png`, `-22-vazio-pdf-render.png`; testes em `FrontEnd/tests/10-relatorios/central-relatorios/comissao-funcionario.spec.ts` e `backend/target/surefire-reports/`.
- A primeira falha Playwright de login veio de um artefato Angular stale e foi sanada com build/restart seguro; o contexto de falha capturou o formulário com valor de senha e foi removido. Nenhuma credencial foi adicionada ao Git.

### 5. Homologar e continuar

- Retomada do Grupo 23 registrada na seção seguinte. O cabeçalho Jasper do Grupo 22 segue reprovado e requer investigação separada limitada a novo ciclo; não repetir os três caminhos já tentados.
- O Grupo 22 permanece parcial; os resultados do Grupo 23 não alteram sua reprovação. Homologação geral de relatórios continua PARCIAL.

## Grupo 23 — Horas vendidas

**Parecer DEV: PARCIALMENTE HOMOLOGADO — 11/14 controles aplicáveis aprovados (78,6%); 3 bloqueados, 0 pendentes e 0 reprovados.** Não declarar homologação integral: faltam a regra da média por área, ator QA não ADMIN para o ramo de permissão, e o PDF de referência para comparação direta.

- Branch `neritech/master`; base publicada `ee44abfa7df4a2922be91afe5e572c942ea2b8c1`. Escopo: rota/relatório `relatorios/horas-vendidas`, consulta somente leitura, filtros, CSV e PDF; sem migration ou escrita de negócio.
- DEV reutilizado: PostgreSQL 16.16 `127.0.0.1:5434/nerisys`, Flyway 31 migrations até V386, Spring Boot `:8080` readiness `UP`, Angular `:4200`. Runner confirmou PostgreSQL, backend, Angular, autenticação real e Playwright; fixtures QA23 foram removidas e contagem final foi zero. HML/PRD não usados.
- Fontes: `itens_os_servicos` + `ordens_servico`, estados, funcionários, serviços/áreas e veículo/modelo/ano. Consulta usa `TenantContext`, joins incluem empresa e identificadores de grupo preservam funcionários homônimos. Sem migration.
- Regras comprovadas: quatro datas de referência; quatro situações; enum `TipoOS`; agrupamento por funcionário/área; soma de minutos previstos/reais; filtros funcionário/área; opção de modelo/ano; dias úteis inteiros de 1–31; horas >0 e ≤24; período máximo de 12 meses; limite declarado de 5.000 grupos.
- Segurança: autenticação real A/B; anônimo negado; empresa B com `empresaId=1` adulterado não recebeu linhas A. A regra do controller permite ADMIN ou `perm_relatorio_visualizar_relatorios`; não havia ator não ADMIN no provisionamento QA para testar os ramos restantes.

### Aplicabilidade das 42 seções

As seções são catálogo técnico. `A` = aplicável; `N/A` = critério fora do escopo desta consulta somente leitura, com justificativa.

| Seção | Decisão e motivo |
|---|---|
| 01 | A — alvo/rota, branch e checkpoint identificados. |
| 02 | N/A — composição de papéis profissionais não é critério do produto. |
| 03 | A — continuidade e preservação do workspace. |
| 04 | A — serviços DEV e checks reutilizados. |
| 05 | A — fluxo Angular/API/PostgreSQL/Jasper analisado. |
| 06 | A — campos, opções, filtros, ações e estados inventariados. |
| 07 | A — 14 controles independentes na matriz. |
| 08 | A — horas e estados de ordens de oficina são regra do relatório. |
| 09 | A — período, agrupamento, IDs e parâmetros de jornada validados. |
| 10 | N/A — não há documentos brasileiros ou campos mascarados. |
| 11 | N/A — a tela não cria, altera ou exclui registros de negócio. |
| 12 | A — consultar, resetar, CSV e PDF foram verificados. |
| 13 | A — situações, tipos, agrupamentos e filtros foram testados. |
| 14 | N/A — a tela filtra estados da O.S., mas não altera ciclo/transições; filtro está em REL-23-SITUACOES. |
| 15 | A — dependências diretas de O.S., serviço, funcionário e veículo foram conferidas. |
| 16 | N/A — não inicia nem conclui jornada operacional; a jornada de consulta/exportação está coberta em 12/35. |
| 17 | N/A — consulta somente leitura não produz impacto downstream nos módulos de origem. |
| 18 | N/A — a funcionalidade não executa escrita/transação de negócio; fixture é infraestrutura de teste. |
| 19 | A — autorização, validações e SQL tenant-scoped revisados/testados. |
| 20 | A — API real e parâmetros inválidos testados diretamente. |
| 21 | A — schema, PostgreSQL e Flyway DEV verificados; sem migration. |
| 22 | A — camadas atuais e saída limitada revisadas. |
| 23 | A — autenticação, TenantContext e manipulação de empresa testados. |
| 24 | A — `@PreAuthorize` inspecionado; ramo não ADMIN bloqueado por ausência de ator QA. |
| 25 | A — sessões reais A/B e tentativa `empresaId` adulterado. |
| 26 | A — minimização de exportação revisada; sem documento/contato de cliente. |
| 27 | A — hierarquia, estados e ações da interface exercitados. |
| 28 | A — rótulos, datas pt-BR e legibilidade do PDF extraído conferidos. |
| 29 | N/A — não há modal, drawer ou formulário CRUD. |
| 30 | A — inicial, resultado, erro de parâmetros, desabilitado e vazio cobertos. |
| 31 | A — 320, 375, 390, 768, 1024, 1280, 1440 e 1920 px. |
| 32 | A — axe nos três estados e foco por teclado. |
| 33 | N/A — não há SLO nem volume representativo aprovado para um critério de latência; cap de 5.000 grupos é validado no código, sem alegação de benchmark. |
| 34 | N/A — nenhuma integração externa é dependência do relatório. |
| 35 | A — CSV/PDF preenchido e vazio gerados e verificados. |
| 36 | A — Playwright autenticou pela tela real de login. |
| 37 | A — suíte direcionada escolhida pelo risco; regressão global reservada ao marco final. |
| 38 | A — fixtures fictícias, homônimos, estados, tipos, empty e empresa B. |
| 39 | A — defeitos de resultado/exportação corrigidos e retestados; sem repetir a causa bloqueada. |
| 40 | A — JSON, CSV, PDFs e capturas persistidos; sessões e traces não versionados. |
| 41 | A — matriz e checkpoint atualizados com status objetivos. |
| 42 | A — entrega incremental e confirmação de Git/remote neste marco. |

### Controles e evidências

- **11 APROVADOS:** `REL-23-ESCOPO`, `REL-23-SITUACOES`, `REL-23-AGRUPAMENTO`, `REL-23-CAPACIDADE`, `REL-23-FILTROS`, `REL-23-PDF`, `REL-23-CSV`, `REL-23-VALIDACAO`, `REL-23-SEGURANCA-TENANT`, `REL-23-LGPD` e `REL-23-A11Y-RESPONSIVO`.
- **3 BLOQUEADOS:** `REL-23-MEDIA-AREA` (sem fórmula de negócio), `REL-23-PDF-FIDELIDADE` (PDF original inventariado em caminho externo ao workspace) e `REL-23-PERMISSAO` (ator QA não ADMIN não provisionado). Nenhum controle ficou pendente/reprovado.
- Playwright direcionado: **2/2 testes passaram** (setup real de autenticação + 1 spec de relatório), 0 falhas/ignorados/flaky; execução do alvo ~24 s. Cobriu consulta/UI, filtros, 13 parâmetros inválidos (HTTP 400), CSV com BOM e neutralização de fórmula, PDF cheio/vazio, Axe (0 violações nos três estados), foco e oito viewports; sessão B confirmou isolamento.
- Build incremental backend ~5 s; Angular já saudável, recompilação hot 0 s; criação/limpeza de fixture <1 s. `pdfinfo` validou ambos PDFs (1 página, A4 paisagem); `pdftotext` confirmou empresa/período/dados/totais no preenchido e cabeçalho/mensagem sem linhas técnicas no vazio. PostgreSQL/Flyway/readiness passaram.
- Evidências: `relatorio-horas-vendidas-23-counts.json`, `.csv`, `.pdf`, `-vazio.pdf`, `-mobile.png`, `-pdf-render.png`, `-vazio-pdf-render.png`; spec `horas-vendidas.spec.ts`; runner `scripts/dev/test-relatorio-horas-vendidas.sh`; fixtures `grupo23-criar.sql`/`grupo23-limpar.sql`. Inventário das quatro referências atualizado para `VALIDACAO_PARCIAL`; PDF original permanece inacessível.
- A média por área segue deliberadamente desabilitada até definição de divisor, agregação e relação com capacidade informada. Não foram feitas novas tentativas de inferir a regra.

### Continuidade

- Grupo 24 — Custo da hora foi avaliado no checkpoint abaixo; próximo grupo: **25 — Áreas**. Não refazer a suíte do Grupo 23 sem alteração que a afete.
- Homologação de Relatórios permanece **PARCIAL** por bloqueios do Grupo 22, do Grupo 23 e demais controles ainda não avaliados. Não é aprovação para HML/PRD.
- Implementação, testes, fixtures, matriz, inventário e evidências do Grupo 23 publicados em `0282dd4272e18a9432af563227566c56eae498bc`; `git ls-remote origin refs/heads/neritech/master` confirmou o mesmo SHA remoto. Alterações alheias permaneceram fora do commit.

## Grupo 24 — Custo da hora

**Status: PARCIALMENTE HOMOLOGADO — 12/16 controles aplicáveis APROVADOS (75%); 4 BLOQUEADOS, nenhum PENDENTE/REPROVADO. Parecer: NO-GO para HML até resolver os bloqueios aplicáveis.**

**Alvo e base:** rota `/relatorios/custo-hora`; API `/v1/relatorios/custo-hora`; branch `neritech/master`; base publicada `1a3b25d4ee53474422657db2333c09eef84c0e44`; commit do grupo `4915fa2ebcdae6cb3ac08e5dc90b96f1747866b8` publicado e confirmado em `origin/neritech/master`. Ambiente DEV Codex Cloud: PostgreSQL 16.16 em `127.0.0.1:5434/nerisys`, backend `:8080`, Angular `:4200`; 31 migrations Flyway aplicadas até V386, sem pendências. Nenhuma migration criada e nenhum uso de HML/PRD.

**Aplicabilidade do catálogo de 42 seções:** aplicáveis — `01, 03, 04, 05, 06, 07, 08, 09, 12, 13, 15, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 30, 31, 32, 35, 36, 37, 38, 39, 40, 41, 42` (a tela é um relatório de leitura com filtros, APIs, dados multiempresa, exportações e critérios próprios de interface). Não aplicáveis — `02` (perfil profissional não é critério de aceite), `10` (não há campos/documentos brasileiros), `11` (não há CRUD), `14` (relatório não altera ciclo de vida), `16` (não executa jornada operacional transacional), `17` (leitura sem efeitos em módulos dependentes; fonte da O.S. foi analisada em 15/21), `18` (não há gravações/transação multi-tabela), `29` (sem modal/drawer), `33` (nenhum SLO/volume de referência foi definido; não inventar benchmark) e `34` (sem integração externa).

**Inventário funcional avaliado:** período personalizado e cinco atalhos; empresa da sessão; quatro datas de referência da O.S.; custo por funcionário; quatro situações; seis tipos disponíveis; filtros por funcionário e subárea; abrir/fechar filtros avançados; reset; visualizar; resultado com funcionário/área/horas previstas/reais/ordens/serviços/custo informado; CSV; PDF; estados inicial, carregando, erro e vazio. Não foi inventado o cálculo financeiro que não possui fórmula definida; a seleção de subárea permanece explicitamente desabilitada porque não há vínculo serviço–subárea persistido.

**Implementações e correções deste lote:** consulta tenant-scoped e exclusividade das situações; invalidação de resultado e descarte de respostas antigas quando filtros mudam; neutralização de conteúdo CSV iniciado por fórmula; PDF Jasper com título, empresa, período, custo em pt-BR e estado vazio sem linha técnica visível; correções de landmarks/labels/contraste e data inputs claros; controles QA não ADMIN idempotentes para testar permissão real. Revisão não encontrou dados de cliente no DTO/CSV/PDF. Sem alteração de schema.

### Controles e evidências

- **12 APROVADOS:** `REL-24-ESCOPO`, `REL-24-CUSTO-INFORMADO`, `REL-24-SITUACOES`, `REL-24-FILTROS`, `REL-24-ATALHOS-RESET`, `REL-24-PDF`, `REL-24-CSV`, `REL-24-VALIDACAO`, `REL-24-SEGURANCA-TENANT`, `REL-24-PERMISSAO`, `REL-24-A11Y-RESPONSIVO` e `REL-24-LGPD`.
- **4 BLOQUEADOS:** `REL-24-CUSTO` (definir unidade, base de horas e agregação para aplicar o custo); `REL-24-SUBAREAS` (definir/criar vínculo persistido do serviço com subárea); `REL-24-PDF-FIDELIDADE` (PDF original existe apenas no caminho Windows registrado no inventário); `REL-24-FIDELIDADE-VISUAL` (screenshots originais não estão neste workspace para comparação lado a lado). Nenhum controle ficou pendente/reprovado.
- Playwright integrado DEV: **2/2 testes passaram**, 0 falhos/ignorados/flaky (setup de login real + spec do relatório). Cobriu cinco atalhos e Resetar, alternância dos filtros avançados, consulta, situações/tipos, quatro datas de referência, filtro funcionário, 7 combinações inválidas (HTTP 400), CSV UTF-8 BOM com 7 cabeçalhos e neutralização de fórmula, PDF preenchido/vazio, Axe (0 violações nos três estados), foco e oito larguras de 320 a 1920 px. Login real ADMIN e ator com `perm_relatorio_visualizar_relatorios` retornaram 200; usuário autenticado sem a permissão recebeu 403; anônimo negado. Empresa B autenticada não recebeu registros/opções QA24 de A mesmo com `empresaId=1` adulterado.
- PDFs validados com `pdfinfo`, `pdftotext` e renders PNG: preenchido e vazio, uma página A4 paisagem; título, empresa, período, custo `R$ 125,50`, linha/horas e mensagem vazia confirmados; sem registro técnico exposto. CSV real conferido: BOM, colunas esperadas e valor `=1+1...` neutralizado.
- PostgreSQL DEV real e Flyway passaram; fixtures QA24 foram removidas e o runner confirmou zero resíduos. Dois atores e dois grupos sintéticos de QA DEV foram criados/reutilizados por endpoints reais; senha aleatória em arquivos privados `.dev/qa-report-actor-*` (modo 600, ignorados pelo Git) e sessões dos atores encerradas. Esses registros permanecem no tenant QA para reuso. Nenhuma credencial foi versionada.
- Durações observadas no lote: build Maven incremental 4–7 s quando controller/template mudaram; backend DEV ~29 s para inicialização, Angular reutilizado (0 s); Playwright final 34 s (33,87 s medidos); fixtures e limpeza <1 s; health, `SELECT 1` e Flyway sem pendência. O runner agora pula Maven quando `pom.xml` e `backend/src/main` não mudaram em relação ao jar.
- Evidências: `FrontEnd/playwright/artifacts/relatorio-custo-hora-24-counts.json`, `.csv`, `.pdf`, `-vazio.pdf`, `-mobile.png`, `-pdf-render.png` e `-vazio-pdf-render.png`; spec `FrontEnd/tests/10-relatorios/central-relatorios/custo-hora.spec.ts`; runner `scripts/dev/test-relatorio-custo-hora.sh`; fixtures `qa-referencias/relatorio/fixtures/grupo24-criar.sql`/`grupo24-limpar.sql`. Inventário das três referências marcado `VALIDACAO_PARCIAL`; comparação visual/PDF segue bloqueada por arquivos originais indisponíveis.

**Próximo grupo:** 25 — Áreas. Reutilizar os serviços DEV e os controles/evidências do Grupo 24; não repetir sua suíte sem alteração relacionada.

## Grupo 25 — Áreas

**Status: PARCIALMENTE HOMOLOGADO — 7/9 controles aplicáveis APROVADOS (77,8%); 2 BLOQUEADOS, nenhum PENDENTE/REPROVADO. Parecer: NO-GO para HML até obter e comparar as referências originais.**

**Alvo e base:** rota `/relatorios/areas`; API `/v1/relatorios/areas`; branch `neritech/master`; base com grupo 24 publicado em `4915fa2ebcdae6cb3ac08e5dc90b96f1747866b8`. Codex Cloud DEV: PostgreSQL 16.16 em `127.0.0.1:5434/nerisys`, backend `:8080`, Angular `:4200`; 31 migrations Flyway até V386, sem pendências. Sem alteração de schema ou migration.

**Aplicabilidade do catálogo de 42 seções:** aplicáveis — `01, 03, 04, 05, 06, 07, 08, 09, 12, 13, 15, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 30, 31, 32, 35, 36, 37, 38, 39, 40, 41, 42` (consulta de leitura, regras de filtro, dados multiempresa, exportações, segurança e interface). Não aplicáveis — `02` (perfil profissional não é requisito), `10` (sem campos/documentos brasileiros), `11` (sem gravação/CRUD), `14` (sem transição operacional), `16` (sem jornada transacional), `17` (consulta não dispara efeitos em outros módulos), `18` (nenhuma transação de escrita multi-tabela), `29` (sem modal/drawer), `33` (não há SLO/volume de referência aprovado para inventar benchmark) e `34` (sem integração externa).

**Escopo examinado:** busca parcial e vazia por descrição; estado de área e estado de subárea independentes; lista pai/filho e preservação de área sem subárea; totais; exportações CSV/PDF preenchida e vazia; autenticação/permissão e tenant; acessibilidade por teclado e oito larguras responsivas. Dados limitados por `TenantContext`.

**Implementações/correções:** CSV com BOM e neutralização de fórmulas nas descrições de área/subárea; alterações de filtro agora removem resultados/exportações obsoletos e respostas antigas não sobrescrevem novos filtros; PDF vazio preserva nome e cabeçalho do relatório sem imprimir a linha sintética; removidos landmarks duplicados (`main`, `header` de banner e `footer` de contentinfo) e corrigido contraste dos textos secundários. O PDF vazio foi revisado após extração de texto e renderização.

### Controles e evidências

- **7 APROVADOS:** `REL-25-DESCRICAO`, `REL-25-SITUACAO-AREA`, `REL-25-SITUACAO-SUBAREA`, `REL-25-RESULTADO`, `REL-25-EXPORTACAO`, `REL-25-ACESSO-TENANT` e `REL-25-A11Y-RESPONSIVO`.
- **2 BLOQUEADOS:** `REL-25-FIDELIDADE-PDF` (PDF original só consta por caminho Windows externo ao workspace) e `REL-25-FIDELIDADE-VISUAL` (PNG de referência também não está montado no workspace). A tela e PDFs atuais foram avaliados, mas isso não substitui a comparação direta com os originais.
- Teste Playwright DEV direcionado: **2/2 passaram** (setup de autenticação e spec; 0 falhos, ignorados ou instáveis; spec 22,6 s na execução anterior e 22,6 s na finalização com navegação por teclado). Cobertura: busca parcial/vazia; situações de áreas e subáreas e preservação de pais; saída vazia; filtro inválido HTTP 400; login real ADMIN, ator com permissão (200), ator sem permissão (403) e anônimo (403); empresa A isolada da empresa B; CSV BOM e neutralização `=`, `+`; PDFs preenchido/vazio; Axe 0 violações no estado inicial, resultado e vazio; sequência de foco por Tab; larguras 320, 375, 390, 768, 1024, 1280, 1440 e 1920 px sem overflow.
- PostgreSQL DEV respondeu `SELECT 1`; Flyway 31/31 até V386; fixture de quatro áreas e quatro subáreas na empresa A e um conjunto na B foi criada e removida pelo runner; verificação confirmou zero resíduos. Sem dados QA permanentes ou credenciais novas.
- Durações da execução final: build Maven incremental 8 s; início/health backend DEV 29 s; Angular reutilizado (0 s); Playwright 31 s no runner; criação/limpeza fixture <1 s; render e conferência dos PDFs concluídos. Nenhuma suíte geral executada, pois a alteração é localizada e a regressão completa fica reservada ao marco final.
- Evidências: `FrontEnd/playwright/artifacts/relatorio-areas-25-counts.json`, `.csv`, `.pdf`, `-vazio.pdf`, `-pdf-render.png`, `-vazio-pdf-render.png`, `-mobile.png`, `relatorio-areas-25.png`; spec `FrontEnd/tests/10-relatorios/central-relatorios/areas.spec.ts`; runner `scripts/dev/test-relatorio-areas.sh`; fixtures `qa-referencias/relatorio/fixtures/grupo25-criar.sql` e `grupo25-limpar.sql`.

**Próximo grupo:** 26 — Seguradoras. Commit do Grupo 25 publicado: `2e444dec6dd5715bb40bffb05701b267d5d18a2b`. Preservar este checkpoint e não repetir REL-25 enquanto o código relacionado não mudar.

**Status: PENDENTE.**

Referência de tela examinada: `25 - Areas.png`. O PDF foi localizado, sem extração textual ou renderização nesta fase. Implementados busca parcial por descrição, filtro independente de situação para áreas e subáreas, listagem hierárquica, CSV e PDF Jasper. Fonte existente: `departamentos_contabio` e `subareas_oficina` (vínculo `area_id`); leitura limitada pela empresa do TenantContext. Sem alteração de schema.

Arquivos: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioAreasController.java`; `backend/src/main/resources/reports/areas_relatorio.jrxml`; `FrontEnd/src/app/routes/relatorio-areas/`; `FrontEnd/src/app/routes/relatorios/relatorios.service.ts`; `relatorios.routes.ts`; `relatorio-curva-abc/`.

Nenhum build, teste, servidor, banco/Flyway, renderização de PDF ou QA visual foi executado. Próximo grupo: 26.

## Grupo 26 — Seguradoras

**Status: PARCIAL — 8/9 controles aplicáveis aprovados (88,9%); 1 bloqueado; 1 não aplicável.** O único bloqueio é a comparação visual direta: `26 - seguradoras.png` consta em caminho Windows externo e não está disponível neste workspace. Não há PDF original do grupo; fidelidade PDF é NÃO APLICÁVEL, enquanto exportação funcional ficou aprovada.

**Escopo e causa raiz:** filtro por nome fantasia/razão social, situação, estado e cidade dependente, resultado, CSV/PDF, acesso, tenant, acessibilidade, responsividade e desempenho. A consulta usa `seguradoras` e TenantAccess. `estado` e `cidade` já existem no schema inicial V1; a checagem de banco confirmou Flyway DEV 31/31 até V386. Não há migration V370 neste checkout nem necessidade de criar/aplicar migration. A tela de relatório só lê o cadastro; nenhum outro módulo foi alterado.

**Implementações e correções:** filtros vazios não enviam parâmetros indefinidos; backend normaliza situação e responde HTTP 400 para valor malformado; mudanças de filtro limpam resultado anterior e respostas obsoletas de consulta/cidades são ignoradas. Tela tem labels/result region e cabeçalhos acessíveis; contraste ajustado. CSV neutraliza conteúdo textual iniciado por fórmula. Jasper imprime empresa/total e estado vazio sem mostrar linha técnica. PDF foi conferido após extração/render; os nomes e total antes não apareciam e o template foi corrigido.

### Aplicabilidade das 42 seções

O catálogo completo está em `.agents/skills/neritech-auto/references/metodologia-42-secoes.md`; avaliação individual e justificativa: `qa-referencias/relatorio/evidencias/grupo26-aplicabilidade-42-secoes.csv` (**36 aplicáveis; 6 não aplicáveis**). Não aplicáveis: 02 (perfil profissional não é critério funcional da tela), 10 (não há campo documental editável ou máscara; CNPJ é dado exibido), 11 (relatório somente leitura; CRUD pertence ao cadastro), 17 (sem escrita/efeito cruzado em outro módulo), 18 (consulta não executa transação de escrita; fixture tem seu próprio cleanup), 34 (nenhuma integração externa).

### Controles e evidências

- **8 APROVADOS:** `REL-26-NOME`, `REL-26-SITUACAO`, `REL-26-LOCALIDADE`, `REL-26-RESULTADO`, `REL-26-EXPORTACAO`, `REL-26-ACESSO-TENANT`, `REL-26-A11Y-RESPONSIVO` e `REL-26-PERFORMANCE`.
- **1 BLOQUEADO:** `REL-26-FIDELIDADE-VISUAL`; PNG original externo ausente. **1 NÃO APLICÁVEL:** `REL-26-FIDELIDADE-PDF`; não há PDF de referência no inventário.
- Playwright DEV direcionado: **2/2 passaram**, 0 falhos/ignorados/instáveis. Login real, nome parcial/vazio, situação, UF/cidade, resposta fora de ordem, invalidação de resultado, CSV/PDF preenchido e vazio, anonimato/permissões/tenant A-B, Axe nos três estados, foco e oito larguras.
- Desempenho: consultas com 10/100/1.000 linhas em 61/48/46 ms; 1.000 linhas renderizadas em 537 ms. Limites de aceitação do runner: <2 s por consulta e <5 s para renderização nessa amostra DEV.
- PostgreSQL DEV `127.0.0.1:5434/nerisys`: `SELECT 1`, role autenticada e Flyway 31 migrations até V386; schema base contém estado/cidade. Backend/Angular reutilizados com health checks, sem rebuild/restart. Execução Playwright final 34 s; criação/limpeza fixture <1 s; PDFs renderizados em um página cada. Fixtures QA/performance removidas; zero resíduos.
- Evidências: `FrontEnd/playwright/artifacts/relatorio-seguradoras-26-counts.json`, `.csv`, `.pdf`, `-vazio.pdf`, `-pdf-render.png`, `-vazio-pdf-render.png`, `-mobile.png`, `.png`; `FrontEnd/tests/10-relatorios/central-relatorios/seguradoras.spec.ts`; `scripts/dev/test-relatorio-seguradoras.sh`; fixtures `qa-referencias/relatorio/fixtures/grupo26-criar.sql` e `grupo26-limpar.sql`.
- Commit publicado de Grupo 25: `2e444dec6dd5715bb40bffb05701b267d5d18a2b`. Sem regressão geral: mudança localizada; regressão completa permanece para o marco de encerramento do conjunto de relatórios.

**Próximo grupo:** 27 — Fornecedores. Reusar ambiente DEV e manter bloqueio visual de Grupo 26 até o PNG original ser disponibilizado; não repetir testes REL-26 sem alteração que afete seu resultado.

## Grupo 27 — Fornecedores

**Status: PENDENTE.**

Referência de tela `27 - Fornecedores.png` examinada. A consulta usa `fornecedores` e seus vínculos persistidos em `produtos_fornecedores`/`produtos`, com isolamento da empresa autenticada. Implementados filtros PF/PJ, ativo/inativo, produto/peça, UF e cidade dependente; tabela, CSV e endpoint Jasper PDF. Nenhuma migration necessária. O PDF de referência não foi extraído nesta fase.

Arquivos: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioFornecedoresController.java`; `backend/src/main/resources/reports/fornecedores_relatorio.jrxml`; `FrontEnd/src/app/routes/relatorios/relatorio-fornecedores/`; `FrontEnd/src/app/routes/relatorios/relatorios.service.ts`; `relatorios.routes.ts`; `relatorio-curva-abc.ts/html`.

Nenhum build, teste, servidor, banco/Flyway, PDF renderizado ou QA visual foi executado. Próximo grupo: 28 — Serviços.

## Grupo 28 — Serviços

**Status: PARCIAL — PENDENTE; seleção multiempresa em BLOQUEADO.**

A referência `28 - Serviços.png` mostra descrição, área, empresas e faixa de tempo de execução; tela analisada. Implementados filtros de descrição/área/faixa de tempo, dados do cadastro real (`servicos`, `departamentos_contabio`), resultado, CSV e Jasper PDF. A consulta permanece restrita ao TenantContext. A referência requer seleção de empresas, mas não foi comprovada a origem de autorização para acesso multiempresa; a UI mostra a empresa autenticada e a API rejeita IDs externos. Nenhuma migration criada. O PDF de referência não foi extraído nesta fase.

Arquivos: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioServicosController.java`; `backend/src/main/resources/reports/servicos_relatorio.jrxml`; `FrontEnd/src/app/routes/relatorios/relatorio-servicos/`; `FrontEnd/src/app/routes/relatorios/relatorios.service.ts`; `relatorios.routes.ts`; `relatorio-curva-abc.ts/html`.

Nenhum build, teste, servidor, banco/Flyway, PDF renderizado ou QA visual foi executado. Próximo grupo: 29.

## Grupo 29 — Compras

**Status: PARCIAL — 14 controles: 10 APROVADOS, 3 BLOQUEADOS, 1 REPROVADO e nenhum PENDENTE.** Não declarar homologação integral.

As referências `29 - Compras.png`, `29.1 - Compras.png` e `29.2 - Compras.png` foram analisadas anteriormente. Os arquivos originais, inventariados por caminhos Windows, não estão disponíveis no checkout; a comparação visual direta permanece bloqueada. Das 42 seções da skill, 36 são aplicáveis e 6 não aplicáveis, justificadas em `qa-referencias/relatorio/evidencias/grupo29-aplicabilidade-42-secoes.csv`.

**Aprovados:** período/data de referência; autenticação, autorização e isolamento tenant; situações; agrupamentos; identificadores e filtros avançados; tabela/estado vazio; CSV preenchido e vazio; acessibilidade/teclado; responsividade em oito larguras; desempenho em 10/100/1.000 linhas. **Bloqueados:** seleção multiempresa sem autorização confirmada; categoria Serviços sem classificação persistida; comparação visual sem os PNGs-fonte. **Reprovado:** Jasper PDF sem empresa, título, período e total.

DEV validado em PostgreSQL 16.16 `127.0.0.1:5434/nerisys`, com 31 migrations Flyway bem-sucedidas até 386; nenhuma migration foi aplicada. Backend e Angular DEV responderam nos health checks. Build final do backend/JRXML: `BUILD SUCCESS` em 4,24 s. Compilação/rebuild Angular anterior ao checkpoint: build limpo 48,059 s e rebuild incremental 8,442 s.

Playwright dirigido cobriu seis jornadas: consulta e regras de negócio; UI, teclado e responsividade; exportação CSV/PDF preenchida; exportação no estado vazio; desempenho em massas de 10/100/1.000; autenticação/permissões/isolation. Cinco jornadas passaram; a exportação preenchida ficou REPROVADA por conteúdo ausente no PDF. Consulta/renderização mediram 197/231 ms para 10 linhas, 117/163 ms para 100 e 142/858 ms para 1.000; contagens exatas e limpeza verificada. O PDF tem assinatura válida e linhas/identificadores completos; CSV e estado vazio foram validados. Login foi real no DEV. Cada fixture `QA29_` foi limpa e o runner confirmou zero resíduos.

O PDF continuou sem os metadados depois de três abordagens à disposição Jasper (`title`/ordem, `pageHeader`, conteúdo em `columnHeader`/`noData`); a última alteração de disposição foi revertida, e não haverá outra tentativa desta causa nesta rodada. Uma correção independente ampliou a coluna Documento e reduziu Item, preservando os 802 pontos da tabela; o teste passou a localizar `QA29_DOC_ABERTA` integralmente.

Um grep global de “estado vazio” selecionou indevidamente três outros módulos junto com Compras; seus resultados foram excluídos. `scripts/dev/test-relatorio-compras.sh` agora passa explicitamente o arquivo `compras.spec.ts`, para restringir execuções futuras ao escopo desta tela.

Referências de implementação: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioComprasController.java`; `backend/src/main/resources/reports/compras_relatorio.jrxml`; `FrontEnd/src/app/routes/relatorios/relatorio-compras/`; `FrontEnd/tests/10-relatorios/central-relatorios/compras.spec.ts`; `scripts/dev/test-relatorio-compras.sh`.

Evidências detalhadas, resultados de teste, tempos e limitações: `qa-referencias/relatorio/evidencias/grupo29-validacao.md`. Matriz individual: `qa-referencias/relatorio/matriz-requisitos.csv` (`REL-29-*`). Artefatos de saída: `FrontEnd/playwright/artifacts/relatorio-compras-29*`.

**Próximo passo:** retomar a homologação a partir dos controles pendentes/bloqueados de Compras. A próxima tela independente continua sendo Grupo 30 — Compras devolvidas.

## Grupo 30 — Compras devolvidas

**Status: PARCIAL — 14/22 aprovados, 7 bloqueados, 1 reprovado, 0 pendentes.** Não declarar homologação integral.

A aplicabilidade das 42 seções e os resultados por critério estão em `evidencias/grupo30-aplicabilidade-42-secoes.csv`, `matriz-requisitos.csv` e `evidencias/grupo30-validacao.md`. A matriz preserva os quatro IDs iniciais e separa objetivos independentes de tenant, autenticação, RBAC, multiempresa, emissão, situação, crédito, CSV, conteúdo/cabeçalho PDF, UI, acessibilidade, responsividade, performance e fidelidade visual.

**Implementação e dados:** controller parametrizado e tenant-scoped; filtro temporal inclusivo por data de lançamento; créditos agregados por pedido, apresentados como registro informativo; CSV pt-BR seguro; indisponibilidades de emissão/desconto/uso/saldo explicitadas e recusadas pela API. Nenhuma migration foi necessária. Alterações nesta retomada limitaram-se à cobertura Playwright, fixture sem crédito, métricas e documentação; preservadas as alterações pré-existentes dos grupos 27/28.

**Ambiente:** PostgreSQL DEV 16.16 em `127.0.0.1:5434/nerisys`; `SELECT 1`; 31 migrations válidas até 386; backend e Angular saudáveis; runner limpou todas as fixtures QA após cada execução.

**Regressão final do grupo:** Playwright 4 aprovados/1 reprovado em 30,8 s (runner 32 s). Setup de autenticação real, API, UI e performance passaram. CSV contém BOM, fórmula protegida, data e moeda pt-BR; Axe zero violações; Tab, oito resoluções, período inválido, vazio e erro 500 da UI verificados. API verificou período, crédito e exclusão sem crédito, A/B e recusa anônima HTTP 403. Performance: 1.000 itens; consulta 179 ms, renderização 668 ms, PDF 801 ms. Limpeza terminou sem resíduos.

**Bloqueios/reprovação:** não há fonte persistida para emissão, desconto, crédito aplicado/utilizado ou saldo disponível; multiempresa precisa de regra de autorização explícita; cenário negativo de RBAC precisa de usuário QA restrito; originais visuais referenciados não estão acessíveis. PDF é válido, os dados/valores e estado vazio passaram, mas seu cabeçalho omite título, empresa, período e total de linhas. A causa compartilhada recebeu três tentativas nos Grupos 27–29; respeitado o limite, sem nova tentativa aqui.

**Próximo passo:** iniciar o Grupo 31 — Cotação, mantendo o Grupo 30 parcial até resolver os bloqueios/reprovação.

## Grupo 31 — Cotação

**Status: PARCIAL — 12 de 17 controles APROVADOS; 3 BLOQUEADOS, 1 REPROVADO e 1 PENDENTE. Não homologado integralmente.** A matriz contém cada controle verificável e seu resultado independente.

**Concluído:** PostgreSQL DEV `127.0.0.1:5434/nerisys` saudável (PostgreSQL 16.16, Flyway 31 migrations, versão 386); backend e Angular DEV saudáveis. Sem migration. API autenticada verificou período, quatro modelos, estados persistidos, filtros fornecedor/veículo, tenant A/B e recusa anônima. Playwright UI final passou 2/2 (login real + fluxo da tela): consulta, vazio, erro HTTP 500, invalidação, reset, CSV com BOM/data pt-BR/neutralização de fórmula, PDF `%PDF`, Axe sem violações, teclado e viewports 320/375/390/768/1024/1280/1440/1920 sem overflow. Performance com 1.000 linhas: API 401 ms e renderização 740 ms (limites 2 s/5 s). `RelatorioCotacoesJasperTemplateTest` passou 2/2 para PDF com linhas e vazio.

**Reprovado:** o PDF gerado contém grupos, fornecedor, estado e itens, e o PDF vazio apresenta mensagem, mas faltam título, empresa, período e total de linhas no cabeçalho. O Playwright extraiu a saída real (`relatorio-cotacoes-31.txt`). Três tentativas da mesma causa Jasper não resolveram; foram encerradas conforme o limite da metodologia. O controle `REL-31-PDF-CABECALHO` permanece REPROVADO. Não se repetiu o ciclo.

**Bloqueios de domínio/acesso:** schema atual não persiste ofertas, preço por fornecedor, vencedor ou estados de resposta; a ordenação por menor preço é recusada (HTTP 400). Não se habilitou seleção de outras empresas, pois não existe política de autorização multiempresa confirmada. Teste visual lado a lado depende das referências que o inventário localiza em caminho Windows não montado. A permissão para usuário autenticado sem privilégio segue PENDENTE porque não há identidade QA restrita provisionada; o acesso anônimo foi testado e negado (403).

**Correção de acessibilidade:** Axe identificou inicialmente contraste insuficiente e tabela rolável sem foco. Os textos auxiliares receberam contraste AA, campos de data passaram a fundo claro com texto escuro, e a tabela tornou-se grupo focável com indicador de foco. Reexecução final confirmou zero violações. O teste também agora informa seletores/resumos detalhados quando Axe falhar.

**Fixture DEV:** antes da criação, `0|0|0|0`; fixture: 2 fornecedores, 6 cotações, 1006 itens e 2 vínculos; após o runner, cleanup confirmou `0|0|0|0`. Nenhum dado de HML/PRD foi usado.

**Evidências:** `evidencias/grupo31-validacao.md`; `evidencias/grupo31-aplicabilidade-42-secoes.csv`; `matriz-requisitos.csv`; `FrontEnd/tests/10-relatorios/central-relatorios/cotacoes.spec.ts`; `scripts/dev/test-relatorio-cotacoes.sh`; artefatos locais `FrontEnd/playwright/artifacts/relatorio-cotacoes-31.csv`, `relatorio-cotacoes-31.pdf`, `relatorio-cotacoes-31.txt`, `relatorio-cotacoes-31-performance.json`, `relatorio-cotacoes-31-ui.pdf` e capturas 390/1440.

**Próximo controle:** manter o Grupo 31 parcial; retomar a correção do cabeçalho PDF somente em ciclo futuro com nova hipótese/causa, provisionar identidade QA restrita e disponibilizar as referências originais no workspace. Seguir com o Grupo 32 após registrar/publicar este checkpoint; não reexecutar controles já aprovados sem alteração relacionada.

## Grupo 32 — Curva ABC de compras

**Status: PARCIAL — 16/19 APROVADOS; 2 BLOQUEADOS; 1 REPROVADO.** Não há controles aplicáveis pendentes.

O relatório consulta `lancamentos_compra` e `itens_lancamento_compra` no tenant da sessão. Filtra por lançamento ou emissão, classifica por quantidade ou valor com cortes acumulados de 85%/95%, agrega produto persistido ou descrição não vinculada e oferece linhas analíticas. O acesso multiempresa segue bloqueado até existir uma política de autorização comprovada. Não foi necessária migration.

A autenticação DEV real, API, interface, isolamento entre tenants A/B, ator autenticado sem permissão, estados da tela, teclado, Axe e oito larguras foram testados. Em 1.000 itens, API levou 306 ms e consulta/renderização 590 ms. A fixture de 8 compras e 1.007 itens foi removida; verificação final encontrou zero resíduo. O PostgreSQL DEV respondeu em 16.16; Flyway validou 31 migrations até a versão 386, sem execução de migrations pelo runner.

O PDF com dados contém os grupos A/B/C, valores, fornecedores e detalhes analíticos; valores nulos não aparecem como texto `null`. O PDF vazio contém a mensagem sem dados. O cabeçalho PDF continua REPROVADO: título, empresa, período e total de produtos não aparecem na saída extraída. Não foi repetido o ciclo de correção Jasper já tentado três vezes em Grupo 31 sem nova hipótese. A comparação visual está BLOQUEADA: os originais do inventário apontam para caminhos Windows fora do workspace. A política multiempresa também está BLOQUEADA; consulta e opções retornam apenas o tenant autenticado.

Arquivos: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioCurvaAbcComprasController.java`; `backend/src/main/resources/reports/curva_abc_compras.jrxml`; `backend/src/test/java/com/neritech/saas/relatorios/CurvaAbcComprasJasperTemplateTest.java`; `FrontEnd/src/app/routes/relatorios/relatorio-curva-abc-compras/`; `FrontEnd/tests/10-relatorios/central-relatorios/curva-abc-compras.spec.ts`; `scripts/dev/test-relatorio-curva-abc-compras.sh`; fixtures `grupo32-criar.sql` e `grupo32-limpar.sql`.

Evidências: `evidencias/grupo32-validacao.md`; `evidencias/grupo32-aplicabilidade-42-secoes.csv`; artefatos locais `FrontEnd/playwright/artifacts/relatorio-curva-abc-compras-32-*`. Próximo grupo: 33 — Curva ABC de estoque; não reexecutar os controles aprovados sem alteração relacionada.

## Grupo 33 — Curva ABC de estoque

**Status: PARCIAL — 18/22 controles APROVADOS, 3 BLOQUEADOS e 1 REPROVADO; nenhum controle aplicável pendente.**

### Ambiente e integridade

PostgreSQL DEV 16.16 em `127.0.0.1:5434/nerisys`, backend Spring Boot e frontend Angular passaram health checks. PostgreSQL respondeu `SELECT 1`; Flyway confirmou 31 migrations concluídas até versão 386. Nenhuma migration foi executada. O runner reutilizou serviços saudáveis e só o banco DEV. Login Playwright real foi usado.

A fixture temporária continha um grupo, 1.005 produtos, 1.006 movimentos, quatro ordens de serviço, quatro itens de produtos, quatro itens de serviços e quatro clientes. Antes da criação não havia marcadores QA33; após cada execução, o cleanup confirmou zero registros em todas essas tabelas. A tela é somente leitura.

### Resultados confirmados

- **API e regra de negócio:** períodos, categorias Peça/Serviço/Cliente, importância por quantidade/valor, limites A/B/C de 85%/95%, exclusão de ENTRADA, agregação de O.S., parâmetros inválidos e isolamento entre tenants foram exercitados. Admin DEV obteve acesso; anônimo e usuário autenticado sem permissão receberam 403.
- **Interface:** consulta, presets, reset, vazio e erro HTTP 500; CSV BOM/semicolons e neutralização de fórmula; botão de PDF com resposta `application/pdf` e arquivo `%PDF`; Axe sem violações; teclado; oito larguras entre 320 e 1920 px sem overflow.
- **Performance:** 1.000 linhas; API 405 ms e renderização 480 ms, abaixo dos limites de 2.000 e 5.000 ms.
- **PDF com dados:** assinatura, linhas A/B/C e ausência de texto `null` aprovadas. O controle de cabeçalho reprovou: título, empresa, período e total não aparecem na extração real.
- **PDF vazio:** mensagem `Nenhum registro encontrado para os filtros.`, assinatura PDF e ausência de `null` aprovadas. A primeira execução falhou apenas porque o teste esperava uma frase diferente; a asserção foi alinhada ao texto apresentado e o reteste passou.

### Rodada final e status dos controles

A rodada completa dirigida executou o setup de autenticação mais os cinco cenários da tela: **5 passaram e 1 falhou**, em 35,3 s de Playwright; a falha foi exclusivamente o controle do cabeçalho acima. A limpeza foi confirmada em zero.

A matriz contém 22 controles independentes: 18 APROVADOS, 3 BLOQUEADOS (vínculo produto/grupo, política multiempresa e acesso aos arquivos de referência) e 1 REPROVADO (cabeçalho Jasper). Não há PENDENTE aplicável. O seletor de grupos permanece desabilitado porque `produtos` não tem relacionamento persistido com `grupos_pecas`; seleção de empresa adicional continua negada até haver política de autorização explícita.

A reprovação do cabeçalho reproduz a causa Jasper documentada nos Grupos 27–31, que já consumiu três tentativas. Não foi iniciado outro ciclo sem hipótese técnica nova. Os arquivos originais PNG/PDF estão referenciados por caminhos Windows fora do workspace; capturas DEV em 390/1440 px foram guardadas localmente, mas não substituem uma comparação direta.

### Evidências e arquivos

- Matriz: `matriz-requisitos.csv` — controles REL-33.
- Aplicabilidade: `grupo33-aplicabilidade-42-secoes.csv` — 42 seções consideradas como catálogo; não tratadas como 42 etapas indiscriminadas.
- Runner e fixture: `scripts/dev/test-relatorio-curva-abc-estoque.sh`, `fixtures/grupo33-criar.sql`, `fixtures/grupo33-limpar.sql`.
- Testes: `FrontEnd/tests/10-relatorios/central-relatorios/curva-abc-estoque.spec.ts`.
- Artefatos locais fora do commit: `FrontEnd/playwright/artifacts/relatorio-curva-abc-estoque-33-*`.
- Nenhum segredo, credencial, token ou estado de sessão foi adicionado ao commit.

**Próximo grupo:** 34 — Entrega de materiais. Não reexecutar controles aprovados do Grupo 33 sem alteração que os afete.

## Grupo 34 — Entrega de materiais

**Status: PARCIAL — 12/15 controles aprovados (80%); cabeçalho do PDF REPROVADO; autorização multiempresa e comparação com originais BLOQUEADAS; nenhum controle executável PENDENTE.**

A validação foi retomada do checkpoint em `neritech/master`. PostgreSQL DEV 16.16 (`nerisys`), backend Spring Boot, Angular e Flyway estavam saudáveis; 31 migrations até a versão 386 foram validadas, sem aplicar migration. Playwright usou autenticação real. Fixtures foram removidas, com contagem final `0 produtos | 0 operações | 0 itens`.

**Aprovado:** regras de entrega/devolução/consumo líquido; filtros e parâmetros; API tenant-scoped e permissões; CSV com neutralização de fórmulas; download e dados tabulares de PDF; PDF vazio; Axe/teclado; responsividade; performance de 1.000 linhas (API 303 ms, renderização 722 ms); integridade/cleanup. O reteste dirigido de interface e performance passou 3/3 incluindo autenticação em 18,1 s. A API passou em 11,3 s no ciclo anterior. O teste Jasper direcionado para dados/vazio passou com 2 testes.

**Reprovado — cabeçalho Jasper:** título, empresa, período, agrupamento, total de itens e quantidade não aparecem na extração real do PDF; dados de linha e PDF vazio são válidos. Três tentativas na mesma causa (bandas `title`/`pageHeader`, `evaluationTime` e classe das expressões) não exibiram os parâmetros. O limite de tentativas foi atingido; não iniciar outro ciclo sem hipótese técnica nova.

**Bloqueios:** (1) a referência mostra seletor multiempresa, mas não existe política de autorização comprovada; a tela permanece restrita ao tenant autenticado e a API isolou A/B. (2) os arquivos de referência originais apontam para caminhos Windows/OneDrive não montados, portanto não houve comparação visual direta.

Correções e retestes desta etapa: `GROUP BY` de `FUNCIONARIO_INSUMOS`; omissão dos parâmetros opcionais `undefined`; neutralização de fórmulas CSV; contraste de inputs de data; seletor exato do rádio na medição de performance; fechamento XML e mensagem Jasper para resultado vazio. Nenhuma migration foi necessária.

### Evidências e arquivos

- Matriz: `matriz-requisitos.csv` — 15 controles REL-34 independentes e atualizados.
- Aplicabilidade: `evidencias/grupo34-aplicabilidade-42-secoes.csv`.
- Resultado detalhado: `evidencias/grupo34-validacao.md`.
- Runner e fixtures: `scripts/dev/test-relatorio-entrega-materiais.sh`; `fixtures/grupo34-criar.sql`; `fixtures/grupo34-limpar.sql`.
- Testes: `FrontEnd/tests/10-relatorios/central-relatorios/entrega-materiais.spec.ts`; `backend/src/test/java/com/neritech/saas/relatorios/RelatorioEntregaMateriaisJasperTemplateTest.java`.
- Artefatos brutos Playwright foram mantidos localmente em `FrontEnd/playwright/artifacts/relatorio-entrega-materiais-34-*`; fora do commit.

**Próximo grupo:** 35 — Estoque consolidado. Não reexecutar controles aprovados REL-34 sem alteração que possa afetá-los.

## Grupo 35 — Estoque consolidado

**Resultado parcial: 17/21 controles APROVADOS (81%), 1 REPROVADO, 3 BLOQUEADOS e 0 PENDENTES.** Não há homologação integral.

### Ambiente e execução

- Branch `neritech/master`; PostgreSQL DEV 16.16 em `127.0.0.1:5434/nerisys`, backend Spring Boot em `:8080` e Angular em `:4200`. Login Playwright feito pelo formulário real DEV.
- O banco respondeu `SELECT 1`; Flyway validou 31 migrations até versão 386. Nenhuma migration foi aplicada. Todas as fixtures e consultas ficaram no DEV.
- Cada runner confirmou marcadores iniciais vazios, criou fixture sintética com 1.008 produtos, 1.008 saldos e 1.006 movimentos, e limpou até `0|0|0`.
- A UI/API/PDF foram compiladas/atualizadas somente para mudanças pertinentes. Playwright executou cenários dirigidos; não houve regressão geral do catálogo.

### Controles verificados

- **API e regra:** API validou saldo atual 7, saída 3 e valor 36 para QA35_PECA_A; níveis analítico/sintético, faixa por código e descrição, peças/insumos independentes, estoque zero, inativos, inventário/ajuste e limites por período. Empresa B retornou somente seu marcador; chamadas anônimas e usuário sem permissão receberam 403; dados de outra empresa foram recusados.
- **UI e acessibilidade:** login, filtros, reset, resultado, vazio, erro HTTP 500, navegação/foco e Axe passaram. O teste verificou oito viewports (320–1920 px) sem overflow.
- **CSV:** UTF-8 BOM, cabeçalhos e proteção contra fórmula passaram no CSV baixado para texto começando com `=`, `+`, `-` ou `@`.
- **PDF:** download, MIME `application/pdf`, assinatura `%PDF`, linha de dados e estado vazio passaram. Após corrigir largura/alinhamento do JRXML, a extração contém códigos completos `QA35_CSV_FORMULA` e `QA35_PECA_A`, valores esperados e nenhum literal `null`. Estado vazio contém `Nenhum produto ou movimento encontrado.`
- **Performance:** 1.000 produtos exatos; API em 369 ms e renderização em 695 ms, abaixo de 2.000 ms e 5.000 ms. Evidência em `FrontEnd/playwright/artifacts/relatorio-estoque-consolidado-35-performance.json`. As 3 linhas extra de fórmulas não correspondem ao prefixo de performance QA35_PERF e não alteram essa medição.

### Falhas e bloqueios

- **REPROVADO — metadados do cabeçalho PDF.** O texto extraído de `relatorio-estoque-consolidado-35.txt` inicia com as colunas; não contém título “Estoque consolidado”, empresa, período nem resumo dos totais. As linhas do relatório são impressas corretamente. O defeito é recorrente nas bandas/metadados Jasper e já chegou ao limite de três tentativas da mesma causa nos grupos precedentes; não foi aberto outro ciclo sem hipótese técnica nova.
- **BLOQUEADO — saldo histórico.** `estoques.quantidade_atual` é o snapshot atual. O schema não possui snapshot/histórico uniforme para reconstruir saldo exato na data final para todo produto; o valor atual e as movimentações do intervalo permanecem explicitados na tela.
- **BLOQUEADO — multiempresa.** A referência mostra empresas adicionais, mas falta política de autorização cross-tenant comprovada. O filtro continua restrito à empresa autenticada.
- **BLOQUEADO — comparação visual.** Os 2 PNG e o PDF originais do inventário apontam para OneDrive/Windows e não estão montados no workspace. Capturas e PDFs DEV permanecem evidência funcional, não substitutos para comparação direta.

### Evidências e retomada

- Matriz objetiva: `matriz-requisitos.csv` — 21 controles independentes com os seis status definidos.
- Aplicabilidade do catálogo: `evidencias/grupo35-aplicabilidade-42-secoes.csv` — todas as 42 seções avaliadas; 36 aplicáveis e 6 justificadamente não aplicáveis.
- Implementação/testes: `FrontEnd/tests/10-relatorios/central-relatorios/estoque-consolidado.spec.ts`; `scripts/dev/test-relatorio-estoque-consolidado.sh`; `fixtures/grupo35-criar.sql`; `fixtures/grupo35-limpar.sql`.
- Playwright dirigido final: API + setup 2/2 em 19,5 s; UI + setup 2/2 em 23,3 s; PDF + setup 2/2 em 9,4 s. Os três runners confirmaram cleanup `0|0|0`.
- PDFs, CSV, texto extraído e capturas DEV estão em `FrontEnd/playwright/artifacts/relatorio-estoque-consolidado-35-*` localmente e não contêm credenciais. Não foram adicionados ao commit.

**Próximo grupo independente:** 36 — Estoque mínimo. Não repetir controles aprovados do Grupo 35 sem mudança que possa afetá-los. Os três bloqueios e a reprovação continuam abertos.

## Grupo 36 — Estoque mínimo

**Resultado parcial: 18/21 controles APROVADOS (86%), 1 REPROVADO, 2 BLOQUEADOS e 0 PENDENTES.** Não há homologação integral.

### Ambiente e execução

- PostgreSQL DEV 16.16 em `127.0.0.1:5434/nerisys`; backend Spring Boot em `:8080`; Angular em `:4200`. Playwright autentica pelo formulário real DEV.
- Banco respondeu `SELECT 1`; Flyway validou 31 migrations até versão 386. Nenhuma migration foi aplicada.
- Fixture começou em `0|0|0`, criou 1.012 produtos, 1.011 saldos e nenhum movimento; cada runner confirmou cleanup `0|0|0`.
- Todos os dados/testes foram executados em DEV. Não foi repetida regressão geral do catálogo.

### Controles verificados

- **Regras API:** saldo igual a mínimo, abaixo, mínimo zero, mínimo nulo/produto sem linha de estoque, estoque zero positivo, ativo/inativo, peças/insumos e busca por código/descrição. QA36_Peca abaixo: saldo 2, mínimo 5, diferença 3. Busca SQL maliciosa permaneceu parametrizada; combinações inválidas foram rejeitadas com HTTP 400.
- **Segurança:** tenant A/B ficou isolado; ID externo foi rejeitado. Admin autenticou por tela; ator anônimo e ator sem permissão receberam 403. Seleção multiempresa segue bloqueada pela falta de política.
- **Interface:** resultado, vazio, erro HTTP 500 e reset passaram; Visualizar aguarda o carregamento da empresa. Axe passou nos estados com linhas/vazio. A região de tabela recebeu foco por teclado; oito viewports (320–1920 px) não transbordaram.
- **CSV:** download com BOM/cabeçalhos passou; textos começando com `=`, `+`, `-`, `@` são escapados como texto. Foi corrigida uma vulnerabilidade de fórmula.
- **PDF:** download e assinatura, linhas, diferença e coluna Situação passaram; o espaçamento foi corrigido para separar situação/valor. A extração não contém `null`. PDF vazio imprime `Nenhum item corresponde aos filtros selecionados.`.
- **Performance:** 1.000 produtos exatos; API 1.717 ms e renderização 877 ms, ambos abaixo de 2.000/5.000 ms. Evidência em `FrontEnd/playwright/artifacts/relatorio-estoque-minimo-36-performance.json`.

### Falha e bloqueios

- **REPROVADO — cabeçalho Jasper:** o texto final do PDF começa pelas colunas tabulares e não inclui o título “Estoque mínimo”, empresa ou totais (`Itens`/`Saldo total`). As linhas e a coluna Situação aparecem. O defeito de banda/metadados Jasper já atingiu três tentativas nos grupos anteriores; não repetimos a mesma causa sem hipótese técnica nova.
- **BLOQUEADO — multiempresa:** falta regra explícita para autorizar acesso a empresas adicionais; API restringe ao TenantContext.
- **BLOQUEADO — fidelidade visual:** os dois PNG originais no inventário apontam para OneDrive/Windows e não estão no workspace. Capturas DEV não substituem a comparação direta.

### Correções, evidências e retomada

- O CSV agora neutraliza fórmulas. JRXML inclui a coluna Situação, espaço entre valores e seção vazia explícita. Contrastes, semântica de página/região e espera das opções foram corrigidos.
- Um teste inicial expôs erro de compilação `empresaId` no componente hospedeiro; o input foi restaurado. Um locator estrito foi refinado e as execuções seguintes passaram. A fixture foi isolada pelo prefixo QA36 após observar produto QA persistente do próprio DEV; nada foi alterado nesse registro.
- Matriz: `matriz-requisitos.csv` — 21 controles independentes. Aplicabilidade: `evidencias/grupo36-aplicabilidade-42-secoes.csv` — 42 seções avaliadas, 36 aplicáveis e 6 justificadas como não aplicáveis.
- Testes finais dirigidos (incluindo setup autenticado): API 2/2 em 17,4 s; UI/CSV 2/2 em 15,6 s; PDF (após ajuste JRXML) 2/2 em 16,9 s; performance 2/2 em 14,0 s. Todos os runners terminaram com cleanup `0|0|0`.
- Spec/runner: `FrontEnd/tests/10-relatorios/central-relatorios/estoque-minimo.spec.ts`; `scripts/dev/test-relatorio-estoque-minimo.sh`; fixtures `grupo36-criar.sql` e `grupo36-limpar.sql`.
- PDFs/textos, CSV, métricas e screenshots DEV ficam em `FrontEnd/playwright/artifacts/relatorio-estoque-minimo-36-*`, fora do commit.

**Próximo grupo independente:** 37 — Peças. Os bloqueios e a reprovação do Grupo 36 seguem abertos; não repetir controles aprovados sem alteração pertinente.

## Grupo 37 — Peças

**Status: PARCIAL — 11 controles APROVADOS, 1 REPROVADO e 3 BLOQUEADOS; 0 PENDENTES.** O cabeçalho/metadados do PDF estão reprovados. Fidelidade visual, seleção multiempresa e filtro de subgrupo permanecem bloqueados. Não declarar homologação integral.

### Implementação e validação

- Consulta de leitura tenant-scoped sobre `produtos`, `estoques` e `produtos_fiscais`; descrição, fabricante, ordenação, saldo zero, localização, aplicação, custo real e CFOP validados com fixture QA37.
- Corrigidos `%` do SQL interpretados por `String.formatted()`, parâmetros indefinidos serializados pelo Angular, fabricante com espaços periféricos, landmarks duplicados e contraste dos campos. JRXML corrigido para ordem de bandas e campos/opções condicionais.
- PostgreSQL DEV 16.16 em `127.0.0.1:5434/nerisys`; Flyway 31 migrations até V386, sem migration nova. Health checks do backend e Angular passaram antes dos testes.
- Playwright API e autenticação real passaram; validou filtros, detalhes, injeção SQL sem ampliação, empresa A/B, recusa de tenant externo, anônimo e ator sem permissão.
- Playwright UI executou resultado, Axe/foco, oito larguras, CSV, PDF preenchido/resumido/vazio, erro 500 e reset. Os demais assertions passaram; a única soft failure foi a ausência de `Peças - detalhado` no PDF. A extração também não contém empresa/total.
- PDF detalhado contém linhas, fabricante, código fabricante, saldo, custos, preço, CFOP e aplicação; o PDF resumido omite opcionais, e o vazio contém “Nenhuma peça encontrada.”. CSV tem BOM e neutraliza `=`, `+`, `-`, `@`.
- Playwright de volume passou: 1.000 linhas; API 484 ms, renderização Angular 585 ms (limites 2.000/5.000 ms). Fixture criada/removida em cada execução; cleanup final confirmou zero linhas QA em produtos, estoques e dados fiscais.
- A retomada confirmou a branch `neritech/master` e validou a integridade do DEV. Os serviços foram inicializados junto da suíte, porque processos de sessão separados terminavam ao fechar o comando; nenhum serviço de HML/PRD foi usado.

### Controles independentes

- `REL-37-TENANT`, `REL-37-FILTROS`, `REL-37-VALIDACAO`, `REL-37-DETALHES`, `REL-37-UI-ESTADOS`, `REL-37-ACESSIBILIDADE`, `REL-37-RESPONSIVIDADE`, `REL-37-CSV`, `REL-37-PDF-DADOS`, `REL-37-INTEGRIDADE` e `REL-37-PERFORMANCE`: APROVADOS.
- `REL-37-PDF-CABECALHO`: REPROVADO; título, empresa e total não aparecem no PDF Jasper extraído. A ausência do cabeçalho já foi registrada em outros relatórios; não foi repetida a mesma sequência de alterações sem hipótese técnica nova.
- `REL-37-MULTIEMPRESA`: BLOQUEADO, sem política documentada de autorização cross-tenant.
- `REL-37-SUBGRUPOS`: BLOQUEADO, sem relação persistida entre produto e `subgrupos_pecas`.
- `REL-37-FIDELIDADE-VISUAL`: BLOQUEADO, pois os PNGs originais constam em caminho Windows externo e não estão montados no workspace.

Aplicabilidade das 42 seções: 36 aplicáveis e 6 não aplicáveis, justificadas em `evidencias/grupo37-aplicabilidade-42-secoes.csv`. Evidência detalhada: `evidencias/grupo37-validacao.md`; spec e runner: `FrontEnd/tests/10-relatorios/central-relatorios/pecas.spec.ts` e `scripts/dev/test-relatorio-pecas.sh`. Artefatos binários permanecem locais em `FrontEnd/playwright/artifacts/relatorio-pecas-37*`.

**Próxima retomada:** investigar o cabeçalho Jasper somente com hipótese nova; os bloqueios restantes dependem da política de acesso multiempresa, da relação de domínio de subgrupos e das imagens de referência.

## Grupo 38 — Insumos

**Status: PARCIAL — PENDENTE; relação subgrupo/insumo e autorização multiempresa em BLOQUEADO.**

As imagens `38 - insumos.png` e `38.1 - insumos.png` foram analisadas individualmente. O PDF existe no inventário, mas não foi extraído: `pdftotext` e execução do Python do ambiente estão indisponíveis; sem renderização nesta fase. Implementados filtros por marca/fabricante, ordenação por descrição/código, intervalo de descrição e localização, tabela, CSV e Jasper sobre `produtos` tipo `INSUMO` e `estoques`. A seleção de empresa permanece tenant-scoped. Não há migration.

O cadastro de subgrupos não tem relação persistida com produto/insumo; o seletor mostra os valores cadastrados e fica desativado, e a API recusa IDs. Nenhum teste, build, servidor, conexão PostgreSQL/Flyway, PDF gerado/renderizado ou comparação foi executado.

Arquivos: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioInsumosController.java`; `backend/src/main/resources/reports/insumos_relatorio.jrxml`; `FrontEnd/src/app/routes/relatorios/relatorio-insumos/`; `FrontEnd/src/app/routes/relatorios/relatorios.service.ts`; `FrontEnd/src/app/routes/relatorios/relatorios.routes.ts`; `FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/relatorio-curva-abc.ts/html`.

Próximo grupo: 39 — Fabricantes.

## Grupo 39 — Fabricantes

**Status: PENDENTE.**

A imagem `39 - Fabricantes.png` foi analisada. O PDF está no inventário, mas não foi extraído nesta fase: `pdftotext` não está instalado e renderização não está autorizada. Implementado filtro sobre `fabricantes_pecas` (descrição, situação ativo/inativo e faixa alfabética, com prefixo quando “Até” está vazio), resultado, CSV e Jasper. O indicador `bloqueado` permanece independente do status `ativo`; o relatório respeita somente a situação mostrada. Consulta tenant-scoped. Sem migration.

Arquivos: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioFabricantesController.java`; `backend/src/main/resources/reports/fabricantes_pecas_relatorio.jrxml`; `FrontEnd/src/app/routes/relatorios/relatorio-fabricantes-pecas/`; `FrontEnd/src/app/routes/relatorios/relatorios.service.ts`; `FrontEnd/src/app/routes/relatorios/relatorios.routes.ts`; `FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/relatorio-curva-abc.ts/html`.

Nenhum teste, build, servidor, PostgreSQL/Flyway, PDF gerado/renderizado ou comparação foi executado. Próximo grupo: 40 — Grupos.

## Grupo 40 — Grupos

**Status: PARCIAL — PENDENTE; situação própria de subgrupo em BLOQUEADO.**

A imagem `40 - Grupos.png` foi analisada; o PDF está listado e não foi extraído (sem `pdftotext`, sem render nesta fase). Implementados filtro por descrição, situação do grupo pai e área, resultado hierárquico, CSV e Jasper usando `grupos_pecas`, `subgrupos_pecas` e `departamentos_contabio`. A situação nos grupos usa `grupos_pecas.ativo`; a linha de subgrupo não inventa status individual e mostra traço, pois o schema não tem flag de situação em `subgrupos_pecas`. Filtros ativo/inativo sobre subgrupos correspondem ao estado do grupo pai. Sem migration.

Arquivos: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioGruposPecasController.java`; `backend/src/main/resources/reports/grupos_pecas_relatorio.jrxml`; `FrontEnd/src/app/routes/relatorio-grupos-pecas/`; `FrontEnd/src/app/routes/relatorios/relatorios.service.ts`; `FrontEnd/src/app/routes/relatorios/relatorios.routes.ts`; `FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/relatorio-curva-abc.ts/html`.

Nenhum teste, build, servidor, conexão PostgreSQL/Flyway, PDF gerado/renderizado ou comparação foi executado. Próximo grupo: 41 — Kits.

## Grupo 41 — Kits

**Status: PENDENTE.** A referência PNG foi analisada: relatório sem filtros, com instrução para visualizar antes de baixar PDF. A estrutura existente `kits_produtos_servicos` e `itens_kits_produtos_servicos` foi reutilizada; o endpoint lista todos os kits do tenant, seus itens peça/serviço, quantidades e acréscimos, mantendo kits sem itens. A composição acessa produtos e serviços dentro da mesma empresa. A tela apresenta pré-visualização e botão de PDF Jasper, sem exportação CSV conforme a imagem. Sem migration.

O PDF de referência consta no inventário, mas não teve conteúdo extraído nesta fase. Nenhum build, teste, servidor, banco/Flyway, PDF gerado/renderizado ou comparação visual foi executado.

Arquivos: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioKitsController.java`; `backend/src/main/resources/reports/kits_relatorio.jrxml`; `FrontEnd/src/app/routes/relatorios/relatorio-kits/`; `FrontEnd/src/app/routes/relatorios/relatorios.service.ts`; `FrontEnd/src/app/routes/relatorios/relatorios.routes.ts`; `FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/relatorio-curva-abc.ts/html`.

Próximo grupo: 42 — Contas a pagar.

## Grupo 42 — Contas a pagar

**Status: PARCIAL — PENDENTE; seleção multiempresa em BLOQUEADO.** As três imagens de referência foram analisadas individualmente: escopo com período, data de referência (emissão/vencimento/pagamento), conteúdo (em aberto/liquidado), cinco modelos de organização, orientação paisagem e filtros avançados por plano de despesas, documento, centro de custo, conta bancária, fornecedor e funcionário. Implementados endpoints tenant-scoped de opções/consulta/PDF, tabela com totais, CSV, filtros, layout Jasper retrato e versão paisagem. A consulta reutiliza `fin_contas_pagar` e cadastros financeiros existentes, sem migration. Títulos cancelados são omitidos; null de status é tratado como aberto.

O seletor multiempresa mostrado na imagem não foi habilitado sem comprovação de acesso entre empresas; o endpoint restringe consulta à empresa da sessão. Os três PDFs constam no inventário, mas não foram extraídos nesta fase. Nenhum build, teste, servidor, PostgreSQL/Flyway, PDF gerado/renderizado ou comparação visual foi executado.

Arquivos: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioContasPagarController.java`; `backend/src/main/resources/reports/contas_pagar_relatorio.jrxml`; `backend/src/main/resources/reports/contas_pagar_relatorio_paisagem.jrxml`; `FrontEnd/src/app/routes/relatorios/relatorio-contas-pagar/`; `FrontEnd/src/app/routes/relatorios/relatorios.service.ts`; `FrontEnd/src/app/routes/relatorios/relatorios.routes.ts`; `FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/relatorio-curva-abc.ts/html`.

Próximo grupo: 43 — Contas a receber.

## Grupo 43 — Contas a receber

**Status: PARCIAL — PENDENTE; regra para recebimentos múltiplos e autorização multiempresa em BLOQUEADO.** As três imagens foram analisadas. Implementados filtros por período/data de emissão, vencimento e recebimento; status em aberto/liquidado; agrupamento por emissão, vencimento, recebimento ou plano de receitas; ordenação por data, descrição, devedor, código, plano e tipo de documento; analítico/consolidado; orientação retrato/paisagem; representatividade por tipo de documento; filtros avançados por seguradora, tipo de documento, centro de custo, conta bancária, plano de receita e cliente, com opção de excluir os tipos selecionados. Consulta tenant-scoped sobre `fin_contas_receber`, relações financeiras e `fin_recebimentos_titulos`; inclui prévia, CSV e Jasper. Sem migration.

O seletor de empresa da imagem permanece restrito à empresa autenticada, sem regra verificada para acesso multiempresa. Para data de recebimento, o relatório usa a última data vinculada no histórico de recebimentos; a referência não esclarece como tratar títulos com vários eventos parciais. Nenhum build, teste, servidor, PostgreSQL/Flyway, PDF gerado/renderizado ou comparação foi executado.

Arquivos: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioContasReceberController.java`; `backend/src/main/resources/reports/contas_receber_relatorio.jrxml`; `backend/src/main/resources/reports/contas_receber_relatorio_paisagem.jrxml`; `FrontEnd/src/app/routes/relatorios/relatorio-contas-receber/`; `FrontEnd/src/app/routes/relatorios/relatorios.service.ts`; `FrontEnd/src/app/routes/relatorios/relatorios.routes.ts`; `FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/relatorio-curva-abc.ts/html`.

Próximo grupo: 44 — Balancete.

## Grupo 44 — Balancete

**Status: PARCIAL — PENDENTE; classificação de reembolso, data de referência para fluxos e autorização multiempresa em BLOQUEADO.** As duas imagens de referência foram analisadas: período/empresa/data de referência, status aberto/liquidado, caixas de seleção Pagar/Receber, Tarifas, Reembolsos e Lançamentos bancários, além de tipo de despesa fixa/variável e plano de contas. Implementadas opções e consulta tenant-scoped sobre títulos a pagar/receber e movimentos de caixa, saldo por natureza do plano, débitos/créditos, totais, CSV e Jasper. Nenhuma migration.

Os lançamentos de caixa têm apenas data de movimentação; quando movimentos avulsos, tarifas ou reembolsos são selecionados, o endpoint requer referência Pagamento, sem inferir vencimento ou emissão. Reembolso só é reconhecido quando categoria ou tipo de documento contém “REEMBOLSO”; a convenção precisa de confirmação do domínio. Multiempresa continua restrito à sessão. O PDF está no inventário, mas não foi extraído. Nenhum build, teste, servidor, PostgreSQL/Flyway, PDF gerado/renderizado ou comparação foi executado.

Arquivos: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioBalanceteController.java`; `backend/src/main/resources/reports/balancete_relatorio.jrxml`; `FrontEnd/src/app/routes/relatorios/relatorio-balancete/`; `FrontEnd/src/app/routes/relatorios/relatorios.service.ts`; `FrontEnd/src/app/routes/relatorios/relatorios.routes.ts`; `FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/relatorio-curva-abc.ts/html`.

Grupo 45 concluído nesta etapa como implementação parcial; próximo grupo: 46 — Movimento de caixa.

## Grupo 45 — Fluxo de caixa

**Status: PARCIAL — PENDENTE; seleção multiempresa e referência de data para lançamentos bancários/tarifas em BLOQUEADO.** As três capturas do Grupo 45 foram analisadas no trabalho anterior desta etapa. Implementados filtro de período e data de referência, status aberto/liquidado, agrupamentos semanal/período/diário, modo sintético, contas bancárias, títulos a pagar/receber, tarifas e movimentos bancários. Os dados vêm de `fin_contas_pagar`, `fin_contas_receber`, `fin_recebimentos_titulos` e `fin_fluxo_caixa`, sob TenantContext. Incluídos consulta, CSV limitado a 12 meses, PDF Jasper, prévia incorporada e opções de contas. Sem migration.

O schema dos movimentos de caixa tem data_movimentacao, sem datas de emissão/vencimento; para tarifas e movimentos avulsos a consulta exige referência Pagamento e registra o restante como decisão de regra. A seleção de empresas fica limitada à empresa autenticada até que o acesso multiempresa seja definido. O PDF REF-45 consta no inventário, mas não foi extraído/renderizado. Nenhum teste, build, servidor, conexão ao banco, migration, Playwright, renderização ou comparação visual executado nesta fase.

Arquivos: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioFluxoCaixaController.java`; `backend/src/main/resources/reports/fluxo_caixa_relatorio.jrxml`; `FrontEnd/src/app/routes/relatorios/relatorio-fluxo-caixa/relatorio-fluxo-caixa-grupo.ts/html/scss`; `FrontEnd/src/app/routes/relatorios/relatorios.service.ts`; `FrontEnd/src/app/routes/relatorios/relatorios.routes.ts`; `FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/relatorio-curva-abc.ts/html`.

Grupo 46 implementado parcialmente nesta etapa; próximo grupo: 47 — Demonstrativo de resultado.

## Grupo 46 — Movimento de caixa

**Status: PARCIAL — PENDENTE; acesso multiempresa e saldo inicial histórico em BLOQUEADO.** As duas capturas PNG foram analisadas individualmente. Implementados período, empresa da sessão, seleção de contas, referência por lançamento ou conciliação, modos geral/plano de contas, geral/tarifas, filtros por tipo de documento e plano, opções de saldo anterior e estorno, consulta, CSV, prévia e PDF Jasper. A consulta usa `fin_fluxo_caixa`, `contas_bancarias`, `fin_tipos_documento` e `fin_plano_contas`, com TenantContext. Sem migration.

O domínio tem `data_conciliacao` e campos de snapshot, mas `FluxoCaixaService` não grava `saldo_anterior` nem `saldo_atual`; sem valor histórico anterior, a tela/PDF deixam o saldo como indisponível em vez de inferir pelo saldo atual. O filtro multiempresa mostrado na referência não foi implementado sem política de autorização comprovada. O PDF de referência permanece no inventário, sem extração/renderização. Nenhum teste, build, servidor, conexão ao banco, Flyway, PDF gerado/renderizado ou comparação visual foi executado nesta fase.

Arquivos: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioMovimentoCaixaController.java`; `backend/src/main/resources/reports/movimento_caixa_relatorio.jrxml`; `FrontEnd/src/app/routes/relatorios/relatorio-movimento-caixa/relatorio-movimento-caixa-grupo.ts/html/scss`; `FrontEnd/src/app/routes/relatorios/relatorios.service.ts`; `FrontEnd/src/app/routes/relatorios/relatorios.routes.ts`; `FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/relatorio-curva-abc.ts/html`.

Próximo grupo: 47 — Demonstrativo de resultado.

## Grupo 47 — Demonstrativo de resultado

**Status: PARCIAL — PENDENTE; regras de data contábil de competência, seleção multiempresa e tipo de OS Retorno em BLOQUEADO.** As três capturas PNG foram analisadas individualmente. Implementados período e empresa da sessão, apuração padrão caixa/competência, modo competência, agrupamento por plano raiz, seleção de planos, tipos OS disponíveis, consulta, CSV e PDF Jasper. A matriz de planos desconsiderados é salva por empresa e usada nos relatórios; linhas continuam visíveis enquanto seus valores ficam fora dos totais. A tabela `fin_dre_planos_desconsiderados` foi criada pela migration aditiva V371 (não aplicada nesta fase).

O domínio não persiste uma data de competência nos títulos; até definir a regra contábil, a apuração de competência usa `data_emissao`, explicitado na tela e registrado como pendente. `TipoOS` não contém `RETORNO`; o filtro da referência permanece visível e desabilitado, sem mapeamento inventado. A seleção multiempresa ainda não possui regra de acesso comprovada. O PDF da referência está no inventário e não foi extraído/renderizado. Nenhum teste, build, servidor, PostgreSQL/Flyway, PDF gerado ou comparação visual executado nesta fase.

Arquivos: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioDemonstrativoResultadoController.java`; `backend/src/main/resources/db/migration/V371__configurar_planos_desconsiderados_dre.sql`; `backend/src/main/resources/reports/demonstrativo_resultado_relatorio.jrxml`; `FrontEnd/src/app/routes/relatorios/relatorio-demonstrativo-resultado/`; `FrontEnd/src/app/routes/relatorios/relatorios.service.ts`; `FrontEnd/src/app/routes/relatorios/relatorios.routes.ts`; `FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/relatorio-curva-abc.ts/html`.

Próximo grupo: 48 — DRE por planos de contas.

## Grupo 48 — DRE por planos de contas

**Status: PARCIAL — PENDENTE.** As duas capturas PNG foram analisadas individualmente. A tela oferece período até 12 meses, empresa da sessão, referência emissão/pagamento, situação aberta/liquidada e planos opcionais. O backend consulta títulos a receber/pagar por emissão e pagamentos/recebimentos por data registrada, consolida totais de receita, despesa e resultado, com CSV e Jasper. No pagamento, recebimentos parciais usam fin_recebimentos_titulos; contas a pagar só armazenam data_pagamento e valor_pago no próprio título, então não há histórico de pagamentos parciais para reconstruir.

Arquivos: backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioDrePlanosController.java; backend/src/main/resources/reports/dre_planos_relatorio.jrxml; FrontEnd/src/app/routes/relatorios/relatorio-dre-planos/; FrontEnd/src/app/routes/relatorios/relatorios.service.ts; FrontEnd/src/app/routes/relatorios/relatorios.routes.ts; FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/relatorio-curva-abc.ts/html. O PDF de referência não foi extraído. Sem migration. Nenhum teste, build, servidor, conexão PostgreSQL, Flyway, geração/renderização de PDF ou comparação executado nesta fase.

## Grupo 49 — Boletos bancários

**Status: PARCIAL — PENDENTE; status bancários adicionais e seleção multiempresa em BLOQUEADO.** As duas capturas foram analisadas. Consulta e opções usam fin_boletos_bancarios, títulos a receber, cliente/seguradora, conta bancária, fatura e NF-e, sempre no tenant da sessão. Período por emissão/vencimento, filtros por situação do boleto e situação fiscal, cliente/seguradora, tabela de resultados e PDF Jasper foram conectados ao menu.

O serviço atual persiste EMITIDO, REMESSA_GERADA, estados de retorno/baixa/rejeição; os estados de referência “Falha”, “Salvo” e “Registrado” não possuem equivalentes inequívocos e não foram simulados. O status de nota segue os valores reais da NF-e, convertendo apenas cancelamento, denegação e ausência de status para os rótulos de domínio documentados. O PDF de referência não foi extraído. Sem migration e sem validações nesta fase.

Arquivos: backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioBoletosController.java; backend/src/main/resources/reports/boletos_relatorio.jrxml; FrontEnd/src/app/routes/relatorios/relatorio-boletos/; FrontEnd/src/app/routes/relatorios/relatorios.service.ts; FrontEnd/src/app/routes/relatorios/relatorios.routes.ts; FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/relatorio-curva-abc.ts/html.

## Grupo 50 — Plano de contas

**Status: PENDENTE.** A captura PNG foi analisada. Consulta de plano por descrição/código, natureza contábil, nível hierárquico e situação usa a tabela existente fin_plano_contas, pai, saldo normal, indicador de lançamento e tipo de despesa. A tela inclui filtros, tabela, CSV e Jasper PDF sob a rota financeira. Sem migration.

Arquivos: backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioPlanoContasController.java; backend/src/main/resources/reports/plano_contas_relatorio.jrxml; FrontEnd/src/app/routes/relatorios/relatorio-plano-contas/; FrontEnd/src/app/routes/relatorios/relatorios.service.ts; FrontEnd/src/app/routes/relatorios/relatorios.routes.ts; FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/relatorio-curva-abc.ts/html. O PDF de referência não foi extraído/renderizado. Nenhum teste ou build executado nesta fase.

## Grupo 51 — Tipos de documento

**Status: PENDENTE.** A captura PNG foi analisada. Busca por descrições múltiplas (Enter), filtro de documento fiscal e ativo/inativo consulta fin_tipos_documento da empresa da sessão e apresenta sigla, descrição, flags fiscais/financeiras, credenciamento e situação, com exportações CSV e PDF Jasper. Sem migration.

Arquivos: backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioTiposDocumentoController.java; backend/src/main/resources/reports/tipos_documento_relatorio.jrxml; FrontEnd/src/app/routes/relatorios/relatorio-tipos-documento/; FrontEnd/src/app/routes/relatorios/relatorios.service.ts; FrontEnd/src/app/routes/relatorios/relatorios.routes.ts; FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/relatorio-curva-abc.ts/html. O PDF de referência não foi extraído. Nenhuma validação foi executada nesta fase.


## Grupo 52 — Nota fiscal

**Status: PARCIAL — PENDENTE; decisão de negócio pendente.** As duas capturas PNG foram analisadas individualmente. A consulta usa NF-e reais de saída, faturas, itens, CST/CFOP, cliente e seguradora da empresa autenticada, com filtros por período/modelo/tipo, CSV e Jasper PDF. A tela permite selecionar tipo de nota, status, clientes/seguradoras, CFOP e CST; fornecedor fica indisponível porque não há relação comprovada entre fornecedor e NF-e de saída.

Pendências: a imagem oferece NFS-e/nota de serviços, mas não foi encontrada entidade NFS-e independente; serviço é reconhecido apenas por item SERVICO dentro da fatura/NF-e. `VALIDADA` não existe no enum fiscal persistido. A referência pede excluir ISS retido, mas o modelo não armazena valor de ISS retido; a opção é mantida indisponível e o backend rejeita o parâmetro. O PDF de referência não foi extraído. Nenhum teste/build/conexão/Flyway/PDF ou comparação foi executado nesta fase.

Arquivos: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioNotaFiscalController.java`; `backend/src/main/resources/reports/nota_fiscal_relatorio.jrxml`; `FrontEnd/src/app/routes/relatorios/relatorio-nota-fiscal/`; `FrontEnd/src/app/routes/relatorios/relatorios.service.ts`; `FrontEnd/src/app/routes/relatorios/relatorios.routes.ts`; `FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/relatorio-curva-abc.ts/html`.

## Grupo 53 — Vendas por CST

**Status: PENDENTE.** As duas capturas PNG foram analisadas. O relatório consulta itens de faturas ligadas a NF-e autorizadas de saída, filtra período, CST PIS/Cofins e CFOPs excluídos, e agrupa nos modos analítico, sintético, por peça e por nota. A tela, rota, menu, endpoint, CSV e Jasper PDF estão integrados; os agrupamentos por peça/NF preservam o conjunto de CSTs encontrados.

O PDF de referência não foi extraído/renderizado; nenhum teste, build, runtime, banco ou Flyway foi executado nesta fase. Sem migration.

Arquivos: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioVendasCstController.java`; `backend/src/main/resources/reports/vendas_cst_relatorio.jrxml`; `FrontEnd/src/app/routes/relatorios/relatorio-vendas-cst/`; `FrontEnd/src/app/routes/relatorios/relatorios.service.ts`; `FrontEnd/src/app/routes/relatorios/relatorios.routes.ts`; `FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/relatorio-curva-abc.ts/html`.

## Grupo 54 — NCM

**Status: PENDENTE.** A captura PNG foi analisada. A tela filtra código e descrição no catálogo global `ncm_produtos`, coerente com o cadastro NCM sem `empresa_id`; controller protegido pela permissão de relatório NCM e exportações CSV/Jasper PDF. Não foi criada migration nem cópia de catálogo.

O PDF de referência não foi extraído/renderizado; nenhum teste, build, runtime, conexão ou validação foi executado nesta fase. O Grupo 54 é o último grupo numerado no inventário; todo o inventário 00–54 recebeu implementação, mas requer a etapa de validação prevista.

Arquivos: `backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioNcmController.java`; `backend/src/main/resources/reports/ncm_relatorio.jrxml`; `FrontEnd/src/app/routes/relatorios/relatorio-ncm/`; `FrontEnd/src/app/routes/relatorios/relatorios.service.ts`; `FrontEnd/src/app/routes/relatorios/relatorios.routes.ts`; `FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/relatorio-curva-abc.ts/html`.

Próximo passo: validar posteriormente todos os grupos implementados; neste ciclo solicitado não foram executadas validações.
