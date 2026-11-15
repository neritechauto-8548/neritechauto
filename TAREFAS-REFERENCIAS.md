# Referências visuais — NERITECH AUTO

## Financeiro — Contas

### Contas Bancárias

- Lote 001 — `01 - Contas Bancarias.png`, `01.1 - Contas Bancarias.png`, `01.2 - Contas Bancarias.png` — listagem, cadastro e filtros — **IMPLEMENTADO**.
- Lote 002 — `01.3 - Contas Bancarias.png`, `01.4 - Contas Bancarias.png`, `01.5 - Contas Bancarias.png` — detalhes Geral, Contatos e início da configuração guiada de boleto — **IMPLEMENTADO**.
- Lote 003 — `01.6 - Contas Bancarias.png`, `01.7 - Contas Bancarias.png`, `01.8 - Contas Bancarias.png` — configuração de boleto nas abas Geral, Descontos e Juros — **IMPLEMENTADO**.
- Lote 004 — `01.9 - Contas Bancarias.png`, `01.10 - Contas Bancarias.png`, `01.11 - Contas Bancarias.png` — estados finais da configuração de boleto e ações — **IMPLEMENTADO**.
- Validação MVP — **BLOQUEADO**: Angular e Maven compilam; as migrações V345–V348 e V349–V352 estão aplicadas no banco autorizado (v352). Playwright autenticado confirmou GET HTTP 200, abertura do cadastro/filtros e quatro controles de coluna. A tabela está sem contas bancárias; não gravei dados da captura como se fossem reais e não foi possível validar salvamento nem as abas de detalhe com uma conta existente.

### Plano de Contas

- Lote 001 — `02 - Plano de Contas.png`, `02.1 - Plano de Contas.png`, `02.2 - Plano de Contas.png` — listagem, cadastro e edição — **IMPLEMENTADO**.
- Lote 002 — `02.3 - Plano de Contas.png`, `02.4 - Plano de Contas.png`, `02.5 - Plano de Contas.png` — filtro avançado e seleção das sugestões — **IMPLEMENTADO**.
- Lote 003 — `02.6 - Plano de Contas.png` — formulário de criação, natureza de despesa e hierarquia calculada — **IMPLEMENTADO**.
- Validação MVP — **BLOQUEADO**: rota, GET da API (HTTP 200) e abertura do cadastro foram confirmados. A listagem da empresa autenticada não tem contas reais; não gravei dados de captura ou registros artificiais para validar salvamento/edição. Migrações V349 e V352 aplicadas; exige dado financeiro real para o fluxo persistido.

### Tipos de Documentos

- Lote 001 — `03 - Tipo de DOcumentos.png`, `03.1 - Tipo de DOcumentos.png`, `03.2 - Tipo de DOcumentos.png` — listagem, cadastro, regras e detalhe do tipo de documento — **IMPLEMENTADO**.
- Lote 002 — `03.3 - Tipo de DOcumentos.png`, `03.4 - Tipo de DOcumentos.png` — criação de regras de parcela e filtro avançado — **IMPLEMENTADO**.
- Validação MVP — **BLOQUEADO**: rota, GET da lista e condições fiscais (HTTP 200) e abertura do cadastro foram confirmados. A empresa não tem tipos de documento reais para testar edição/parcelas persistidas; nenhum registro artificial foi criado. Migrações V350 e V352 aplicadas.

### Condições de Pagamento

- Lote 001 — `04 - Condições de pagamentos.png`, `04.1 - Condições de pagamentos.png`, `04.2 - Condições de pagamentos.png` — listagem, cadastro e edição com parcelas normalizadas — **IMPLEMENTADO**.
- Validação MVP — **BLOQUEADO**: rota e GET da API (HTTP 200) foram confirmados, além da abertura dos formulários de cadastro e filtro. A empresa não tem condições reais para validar gravação e leitura de parcelas; nenhum dado de teste foi criado. Migração V351 aplicada com backfill das condições existentes.

### Centro de Custo

- Lote 001 — `05 - Centro de custo.png`, `05.1 - Centro de custo.png`, `05.2 - Centro de custo.png` — listagem e edição de departamentos financeiros compartilhados — **IMPLEMENTADO**.
- Validação MVP — **BLOQUEADO**: GET de departamentos retornou HTTP 200, mas a empresa autenticada não tem centros reais para testar a persistência. A listagem e abertura do cadastro foram verificadas; nenhum dado fictício foi criado. A tela reutiliza departamentos vinculados ao financeiro.

## Financeiro — Pagar e Receber

### Contas a pagar

- Lote 001 — `01 - Contas a pagar.png`, `01.1 - Contas a pagar.png`, `01.2 - Contas a pagar.png` — listagem, cadastro e seleção fornecedor/funcionário — **IMPLEMENTADO**: drawer CDK, campos relacionais, etiqueta financeira e CRUD integrados.
- Lote 002 — `01.3 - Contas a pagar.png`, `01.4 - Contas a pagar.png`, `01.5 - Contas a pagar.png` — parcela/parcelamento, agrupamento e ações múltiplas — **IMPLEMENTADO**: geração transacional de parcelas, agrupamento persistido, liquidação/estorno/remoção em lote.
- Lote 003 — `01.6 - Contas a pagar.png`, `01.7 - Contas a pagar.png`, `01.8 - Contas a pagar.png` — previsão rápida, resumo e detalhe da parcela — **IMPLEMENTADO**: geração por mês/semana, detalhes de parcela e agrupamento.
- Lote 004 — `01.9 - Contas a pagar.png`, `01.10 - Contas a pagar.png`, `01.11 - Contas a pagar.png` — ações, comprovante PDF e listagem — **IMPLEMENTADO**: comprovante Jasper com favorecido, composição líquida e ações PDF/CSV.
- Lote 005 — `01.12 - Contas a pagar.png` — ação liquidar — **IMPLEMENTADO**: liquidação individual e múltipla integradas ao fluxo de caixa.
- Validação MVP — **BLOQUEADO**: V353 aplicada, compilação Maven aprovada, GET e drawer autenticados em HTTP 200, listagem vazia. Não criei registros fictícios; salvamento real, geração Jasper com dados reais e comparação final aguardam uma conta válida existente.

### Contas a receber

- Lote 001 — `02.1`, `02.2`, `02.3 - Contas a receber.png` — listagem, cadastro cliente/seguradora e dados da parcela/valores/parcelamento — **IMPLEMENTADO**: campos relacionais e geração de parcelas integrados.
- Lote 002 — `02.4`, `02.5`, `02.6 - Contas a receber.png` — liquidar/estornar, agrupamento e ações múltiplas — **PARCIAL**: liquidação, estorno e remoção múltiplas persistem; associação de contas abertas em grupo implementada. Falta o passo de geração de nova conta consolidada/parcelas do assistente de agrupamento da referência.
- Lote 003 — `02.7`, `02.8`, `02.9 - Contas a receber.png` — detalhe, anexos e ações/comprovantes — **IMPLEMENTADO NO CÓDIGO**: upload/download local com escopo da empresa e Jasper adicionados.
- Lote 004 — `02.10`, `02.11`, `02.12 - Contas a receber.png` — observações e contas agrupadas — **IMPLEMENTADO NO CÓDIGO**: observações persistidas e consulta do grupo.
- Lote 005 — `02.13`, `02.14`, `02.15 - Contas a receber.png` — parcelar, listagem e liquidação completa — **IMPLEMENTADO NO CÓDIGO**: geração de parcelas e recebimento transacional.
- Lote 006 — `02.16`, `02.17 - Contas a receber.png` — liquidação parcial e parcelas resultantes — **IMPLEMENTADO NO CÓDIGO**: recebimento parcial com saldo e data para nova parcela.
- Comprovante PDF — `COMPROVANTE_RECEBER-1_01-31102026191728.pdf` — template Jasper e endpoint adicionados; renderização com título real pendente.
- Validação MVP — **BLOQUEADO**: V354 aplicada; Maven e build Angular aprovados. Playwright autenticado confirmou lista e drawer, além de respostas HTTP 200 para receber, calendário, previsões e lançamentos migrados. As telas carregaram sem erros de JavaScript; capturas estão em `FrontEnd/playwright/artifacts/financeiro-*.png`. Contas e previsões aparecem vazias para a empresa ativa; não há título real elegível para validar liquidação ou PDF, e não criei transações artificiais.

### Calendário

- Lote 001 — `03 - Calendario.png`, `03.1 - Calendario.png` — calendário mensal com eventos pagar/receber e visualização — **IMPLEMENTADO NO CÓDIGO**: eventos reais por mês e alternância pagar/receber; rota e API autenticadas HTTP 200. Teste com evento real pendente por falta de lançamentos elegíveis.

### Previsões de pagamentos

- Lote 001 — `04 - Previsões de pagamentos.png`, `04.1 - Previsões de pagamentos.png`, `04.2 - Previsões de pagamentos.png` — cadastro/listagem de previsões e geração de contas — **IMPLEMENTADO NO CÓDIGO**: CRUD normalizado e geração rápida por período; rota e APIs autenticadas HTTP 200. Persistência e geração com previsão real pendentes por lista vazia.

### Lançamentos migrados

- Lote 001 — `05 - Lançamentos migrados.png` — listagem pagáveis/recebíveis e importação CSV persistida — **IMPLEMENTADO NO CÓDIGO**: alternância pagar/receber, pesquisa, colunas e importação CSV com persistência e deduplicação; rota e GET autenticados HTTP 200. Importação não exercitada sem arquivo de origem real.

- Migrações do conjunto `Pagar e Receber` — **APLICADAS** no banco local autorizado `localhost:5434/nerisys`: V353 (contas a pagar), V354 (complementos de receber) e V355 (previsões e lançamentos migrados). Flyway confirmou schema na versão 355.

### Movimentação financeira

- Lote 001 — `01 - Lançamentos Bancarios.png`, `01.1 - Lançamentos Bancarios.png`, `01.2 - Lançamentos Bancarios.png` — listagem, estorno e cadastro de lançamento — **IMPLEMENTADO**: lista, busca/filtros, cadastro em drawer CDK, dados de conta/plano/documento, detalhes e estorno integrados.
- Lote 002 — `01.3 - Lançamentos Bancarios.png`, `01.4 - Lançamentos Bancarios.png`, `01.5 - Lançamentos Bancarios.png` — despesa, transferência e detalhe do lançamento — **IMPLEMENTADO**: receitas/despesas e transferência com duas pernas vinculadas e estorno transacional.
- Lote 003 — `01.6 - Lançamentos Bancarios.png`, `01.7 - Lançamentos Bancarios.png`, `01.8 - Lançamentos Bancarios.png` — opções de recibo, recibo em duas vias e recibo em branco — **IMPLEMENTADO**: recibos Jasper de oficina, duas vias e em branco, incluindo personalização das vias e campos do modelo.
- Lote 004 — `02 - Movimento de caixa.png`, `02.1 - Movimento de caixa.png` — filtros de período/empresa/conta, listagem, resumo e detalhe — **IMPLEMENTADO**: períodos rápidos/personalizado, empresa, conta, departamento, resumo e consulta.
- Recibos Jasper — `recibo duas vias empresa.pdf`, `recibo duas vias.pdf`, `recibo oficina.pdf`, `RECIBO_EM_BRANCO-31102026193514.pdf` — recibo de oficina, duas vias e modelo em branco — **IMPLEMENTADO**. API autenticada gerou PDF A4 de uma página para recibo em branco.
- Validação MVP — **BLOQUEADO**: V356 aplicada em `localhost:5434/nerisys`; build Angular aprovado. Playwright autenticado confirmou GET da movimentação e do caixa (HTTP 200), abertura do cadastro e ausência de erros JavaScript; capturas em `FrontEnd/playwright/artifacts/financeiro-movimentacao-*.png`. PDF em branco respondeu HTTP 200 e foi verificado como A4 com uma página. A empresa ativa não tem movimentações reais, portanto gravação/estorno e recibos vinculados a lançamento aguardam dado financeiro elegível; nenhum registro artificial foi criado.

### Boletos bancários

- Lote 001 — `01 - boletos bancarios.png`, `02 - boletos bancarios.png` — listagem, filtros, tabela e ações de remessa, retorno e baixa — **EM EXECUÇÃO**: rota, tela, APIs e persistência V357 implementadas; CSV interno identificado como não transmitido ao banco.
- Validação MVP — **PENDENTE**: build Angular e compilação limpa Maven aprovados; V357 confirmada em `localhost:5434/nerisys`. Playwright autenticado confirmou rota, lista vazia, menu e diálogo; capturas em `FrontEnd/playwright/artifacts/financeiro-boletos-*.png`. Dependências sintéticas (cliente 10, título 19 e conta bancária 7) foram removidas após a tentativa de validação. Retomar no diálogo de remessa: consultar o `value` real da conta no seletor, emitir o primeiro boleto pela interface, importar retorno CSV, solicitar/consultar baixa e comparar visualmente com as duas capturas.

## Peças & Estoque — Entrega e Devolução de materiais

- Lote 001 — `01 - Entrega e Devolução.png`, `01.1 - Entrega e Devolução.png`, `01.2 - Entrega e Devolução.png` — listagem, formulário de entrega e formulário de devolução — **IMPLEMENTADO**.
- Lote 002 — `01.3 - Entrega e Devolução.png`, `01.4 - Entrega e Devolução.png`, `01.5 - Entrega e Devolução.png` — adição de insumos com vínculo à O.S. e seleção de materiais — **IMPLEMENTADO**.
- Lote 003 — `01.6 - Entrega e Devolução.png`, `01.7 - Entrega e Devolução.png`, `01.8 - Entrega e Devolução.png` — adição sem vínculo, quantidades entregues/devolvidas e detalhe — **IMPLEMENTADO**.
- Lote 004 — `01.9 - Entrega e Devolução.png`, `01.10 - Entrega e Devolução.png`, `ENTREGA_MATERIAIS-COMERCIAL_ULTRACAR-31102026163758.pdf` — pré-visualização, personalização, impressão e PDF Jasper — **IMPLEMENTADO**.
- Validação MVP — **BLOQUEADA**: carregamento, pesquisa, colunas, formulários e drawers conferidos com sessão autenticada; o template Jasper compila. O banco não tem O.S. com itens, material com saldo disponível ou entrega pendente para devolução, então gravação real e PDF com dados reais aguardam registros elegíveis.

## Peças & Estoque — Compras, devoluções e agrupamento

Referências identificadas em `C:\Users\alexa\OneDrive\Documentos\sistemas telas\Ultracar NeriTech\ultra new\11 - Peças e Eestoque\05 - Compras` (32 imagens). Originais preservados.

### Compras — listagem, filtros e lançamento

- [x] Lote 001 — `01 - Compras.png`, `01.1 - Compras.png`, `01.2 - Compras.png` — listagem, busca/situação, seleção, cadastro e importação XML NF-e. **IMPLEMENTADO**: Playwright autenticado confirmou listagem HTTP 200, filtros/drawers e CRUD com criação HTTP 201 e exclusão HTTP 204 no banco local. A leitura do XML usa proteção XXE e escopo da empresa. A ação PartsLink24 permanece sem destino configurado na aplicação.
- [x] Lote 002 — `01.3 - Compras.png`, `01.4 - Compras.png`, `01.5 - Compras.png` — formulário de novo lançamento, informações fiscais/financeiras e opções governamentais. **IMPLEMENTADO**: formulário e persistência dos campos complementares; migração aditiva V339 aplicada e confirmada no banco local. Revalidação ponta a ponta dos campos complementares segue junto ao lote 003.
- [x] Lote 003 — `01.6 - Compras.png`, `01.7 - Compras.png`, `01.8 - Compras.png` — opções de ente governamental/operação e destino da operação. **IMPLEMENTADO**: seletores usam as opções da referência; Playwright autenticado confirmou persistência dos três valores na compra criada.
- [x] Lote 004 — `01.9 - Compras.png`, `01.10 - Compras.png`, `01.11 - Compras.png` — tipo de documento, frete e filtro avançado. **IMPLEMENTADO**: busca do tipo mostrado na referência, quatro tipos de frete e filtro Nº OS consultam API real; Playwright autenticado validou os controles e a persistência do tipo de documento.
- [x] Lote 005 — `01.13 - Compras.png`, `01.14 - Compras.png`, `01.15 - Compras.png` — detalhe, itens e seleção de insumos. **VALIDADO**: Playwright autenticado criou lançamento, consultou insumos reais, adicionou e removeu item (HTTP 201/204) e excluiu o lançamento (HTTP 204).
- [x] Lote 006 — `01.16 - Compras.png`, `01.17 - Compras.png`, `01.18 - Compras.png` — configuração fiscal Geral/ICMS/IPI. **IMPLEMENTADO**: campos Gerais/ICMS/IPI e gravação fiscal do item existentes; seletores de NCM/CFOP agora usam os catálogos ativos, preservam código legado e permitem limpar. Verificação de persistência e comparação visual ficam para o MVP final.
- [x] Lote 007 — `01.19 - Compras.png`, `01.20 - Compras.png`, `01.21 - Compras.png` — configuração PIS/COFINS/ICMS interestadual. **IMPLEMENTADO**: campos das três telas e gravação/consulta via dados fiscais do item já existentes; validação MVP permanece para o final.
- [x] Lote 008 — `01.22 - Compras.png`, `01.23 - Compras.png`, `01.24 - Compras.png` — II, IBS/CBS e ações do lançamento. **IMPLEMENTADO**: campos de II, IBS/CBS, ações do lançamento, impressão de etiquetas e autorização já conectados às APIs; rótulos de II e período/valores de ajuste alinhados à referência. Validação MVP final pendente.
- [x] Lote 009 — `01.25 - Compras.png`, `01.26 - Compras.png`, `01.27 - Compras.png` — apuração de tributos, menu de ações e autorização. **IMPLEMENTADO**: resumo fiscal apresenta ICMS/ST/FCP/IPI, ISSQN, PIS/COFINS e ST, II/IOF e IBS/CBS; menu, autorização e remoções seguem conectados, com confirmação global nas exclusões. Pendência: itens “Enviar e-mail” e “Devolver itens” seguem indisponíveis conforme os fluxos ainda não existentes.
- [x] Lote 010 — `01.28 - Compras.png` — financeiro e geração de parcelas. **IMPLEMENTADO**: total, plano/centro, vencimento, quantidade, intervalo, dados por parcela, seleção de conta/tipo e geração ligada ao backend/financeiro; importação permanece desabilitada conforme a referência.
- [ ] Validação final autenticada com Playwright, integração real e comparação visual. **PARCIALMENTE VALIDADA**: listagem, filtros e drawers passaram. O teste fiscal identificou e corrigiu o HTTP 500 por colunas textuais duplicadas em IBS/CBS; uma execução posterior confirmou POST do item, GET do detalhe com valores de tributos persistidos e DELETE do item (201/200/204). O fluxo completo ainda não concluiu por instabilidade da listagem no retorno/novo teste; as compras criadas pelas tentativas foram removidas após conferir que estavam abertas, sem agrupamento, itens ou financeiro. O mapeamento JPA de NCM foi corrigido para `codigo_ncm` e `aliquota_ipi_nacional` conforme a tabela atual, sem mudança de schema; falta uma execução estável final. Também faltam importar XML válido/inválido e comparar os estados visuais na mesma escala.
- [x] Banco local de desenvolvimento: JDBC confirmado como `localhost:5434/nerisys`; Flyway consultado em 11/11/2026 e confirmado na versão 343 (sucesso). Migrações aditivas V338–V343 aplicadas. Não houve `clean`, criação destrutiva nem uso de Docker.

### Compras — impressão de etiquetas

- [ ] Lote 001 — `01.12 - Compras.png` — configuração e pré-visualização da impressão de etiquetas.
- [ ] Validação final autenticada com Playwright.

### Peças & Estoque — devolução de compras

- [ ] Lote 001 — `02 - devoluçao.png`, `02.1 - devoluçao.png` — consulta, filtros de empresa/fornecedor/data, seleção de itens e geração de nota fiscal.
- [ ] Validação final autenticada com Playwright.

### Peças & Estoque — agrupamento de compras

- [ ] Lote 001 — `03 - agrupamento.png` — consulta por empresa/fornecedor e geração de agrupamento.
- [ ] Validação final autenticada com Playwright.

## Peças & Estoque — Cotações

Referências identificadas em `C:\Users\alexa\OneDrive\Documentos\sistemas telas\Ultracar NeriTech\ultra new\11 - Peças e Eestoque\04 - Cotações` (13 imagens PNG, ordenadas numericamente). Fluxo único: listagem, criação, seleção de itens e gestão da cotação/fornecedores.

### Cotações — lotes

- [x] Lote 001 — `01 - Cotações.png`, `01.1 - Cotações.png`, `01.2 - Cotações.png` — listagem, criação, vínculo opcional de marca/modelo.
- [x] Lote 002 — `01.3 - Cotações.png`, `01.4 - Cotações.png`, `01.5 - Cotações.png` — menu de adição e seleção de peças/insumos/itens de O.S.
- [x] Lote 003 — `01.6 - Cotações.png`, `01.7 - Cotações.png`, `01.8 - Cotações.png` — itens cotados, dados e ações da cotação.
- [x] Lote 004 — `01.9 - Cotações.png`, `01.10 - Cotações.png`, `01.11 - Cotações.png` — vínculo de fornecedores e ajuda contextual.
- [x] Lote 005 — `01.12 - Cotações.png` — confirmação de remoção de fornecedor.
- [ ] Validação final de CRUD, persistência, permissões e comparação visual — **BLOQUEADA**: Playwright navegou para a rota, mas a aplicação redirecionou para login sem sessão autenticada. A migração V337 não foi aplicada porque o backend local está executando com perfil `prod`.

**Status:** IMPLEMENTAÇÃO NO CÓDIGO CONCLUÍDA; TypeScript, templates Angular e compilação Maven aprovados. Playwright confirmou a navegação protegida e registrou screenshot em `FrontEnd/artifacts/cotacoes-validacao.png`, porém CRUD, persistência e comparação com usuário autenticado continuam sem validação. A migração aditiva V337 e os endpoints estão no projeto; a migration não foi aplicada ao banco ativo.
## CRM — Templates de e-mail

- Lote 001 — `01 - Templetes de emails.png`, `01.1 - Templetes de emails.png`, `01.2 - Templetes de emails.png`, `01.3 - Templetes de emails.png` — listagem, drawer de cadastro, públicos CRM, validação e tags de cliente. **VALIDADO MVP**: comparação visual no Playwright (1920×923); Angular development build e Maven clean compile aprovados; CRUD autenticado: POST 201, GET 200 após recarga, PUT 200 persistido após recarga e inativação DELETE 204; lista final vazia. Capturas em `FrontEnd/playwright/artifacts/crm-templates-email-{lista,drawer,tags,validacao,final}.png`.
- Referências inventariadas uma vez: 4 PNG; nenhum PDF/JPG/JPEG encontrado.
- Migration aditiva V358 aplicada por Flyway no banco PostgreSQL 15.4 `localhost:5434/nerisys` (v357 → v358). A API obtém a empresa do usuário autenticado e restringe leitura/alteração/inativação ao tenant; teste executado na empresa 12. O registro sintético `TESTE_MVP_` foi inativado e permanece preservado como histórico.
- Ajuste posterior: a linha do template abre a edição; removido o botão “Editar”. A ação agora exibe ícone de lixeira e confirmação “Excluir”; a API DELETE realiza inativação lógica para preservar referências de campanhas e envios. Verificação visual/funcional deste ajuste ainda pendente.
- JasperReports: **NÃO APLICÁVEL** — as referências não mostram impressão, relatório ou PDF.

## CRM — E-mails enviados

- Lote 001 — `01 - emails.png` — pesquisa por assunto, filtros acionáveis, seletor de colunas e histórico com destinatário, usuário remetente, assunto, status e data. **VALIDADO MVP**: referência única comparada à captura autenticada do Playwright em 1920×923; estrutura, rótulos, alinhamentos e estado vazio correspondem. O conteúdo da implementação fica 15 px mais largo à direita por diferença de barra de rolagem entre as capturas.
- Inventário da pasta de referências: 1 PNG; nenhum JPG/JPEG ou PDF. Original preservado.
- Playwright autenticado, empresa 12: listagem GET HTTP 200 consultada no PostgreSQL e retornando sem registros; busca por assunto e filtro avançado de status responderam HTTP 200; alternância e restauração de coluna verificadas; sem erros de página. Capturas em `FrontEnd/playwright/artifacts/crm-emails-lista.png`, `crm-emails-filtros.png` e `crm-emails-colunas.png`.
- CREATE, UPDATE e DELETE/inativação: **NÃO APLICÁVEL** à tela de histórico. O POST existente envia e-mail via SMTP; nenhum envio foi acionado. READ: **APROVADO** para a consulta paginada real, que retornou a lista vazia da empresa autenticada. Flyway v358 permanece atual no PostgreSQL local `localhost:5434/nerisys`; nenhuma migration necessária. JasperReports: **NÃO APLICÁVEL** — a referência não apresenta impressão, relatório ou PDF.

## CRM — Pesquisas

- Referências inventariadas na pasta CRM/04 — Pesquisas: 7 PNG, em lotes de até 3; nenhum JPG/JPEG ou PDF. Originais preservados.
- Lote 001 — `01 - Pesquisas.png`, `01.1 - Pesquisas.png`, `01.2 - Pesquisas.png`: listagem, cadastro inicial/final e modal de questão.
- Lote 002 — `01.3 - Pesquisas.png`, `01.4 - Pesquisas.png`, `01.5 - Pesquisas.png`: questões existentes, abas de análise e filtro de período.
- Lote 003 — `01.6 - Pesquisas.png`: análise individual e estado sem respostas.
- **VALIDADO MVP**: rota `/cliente/crm/pesquisa` adequada com cadastro de mensagens inicial/final, questões dos tipos Única escolha/Múltipla escolha/Classificação/Comentário e opções normalizadas; análise sintética/individual com filtros de período reais; edição pela linha e exclusão pela lixeira com confirmação. Comparação visual em 1920×923 com as sete referências: campos, tabela, formulários, estados vazios e análises conferidos. Diferenças de contexto registradas: a captura de referência mostra a navegação lateral recolhida e a listagem vazia; na aplicação, a navegação está expandida e permanece um registro preexistente (`fsrseer`), que foi preservado. Capturas Playwright em `FrontEnd/playwright/artifacts/crm-pesquisas-lista-final.png`, `crm-pesquisas-form.png`, `crm-pesquisas-sintetica.png` e `crm-pesquisas-individual.png`.
- CRUD Playwright autenticado na empresa 12: CREATE 201 com mensagens e questão/opções, READ 200 após reabrir, UPDATE 200 e valor alterado confirmado após nova leitura, DELETE 204 após confirmação; listagem atualizada e registro de teste removido. Edição por clique na linha e lixeira confirmadas; sem erros de página.
- Frontend `yarn ng build` concluído (exit 0); compilação limpa Maven concluída; backend iniciado no perfil `prod` após conferir JDBC `localhost:5434/nerisys` (PostgreSQL 15.4). Flyway aplicou V359, avançando para v359; migration aditiva verificada. JasperReports: **NÃO APLICÁVEL** — as referências não mostram impressão, relatório ou PDF.

## CRM — Campanhas

- Referências inventariadas em CRM/03 — Campanhas: `01 - campanhas.png` e `01.1 Campanhas.png` (1 lote de 2 PNG); nenhum JPG/JPEG ou PDF encontrado. Originais preservados.
- Requisitos identificados: filtros por público e template; listagem com Nº, Assunto, Público, Canal de envio, Status, Destinatários, Criada em e Criada por; cadastro por empresa e público, escolha de canal e template com prévia do e-mail, envio ao publicar; WhatsApp e agendamento marcados como “Em breve”.
  - **IMPLEMENTADO**: tela de listagem e formulário responsivo, filtros reais por público/template, seleção de colunas, estado vazio, criação/edição ao abrir a linha e exclusão com confirmação. Ações CRUD integradas à API existente, com isolamento por empresa, validação de template ativo e proteção contra exclusão de campanha já enviada.
  - Persistência usa `com_campanhas_marketing`; nenhuma tabela/migração nova foi necessária. Backend compilado e banco local confirmou Flyway v359 atualizado, sem migração pendente.
  - CRUD verificado com API e interface autenticadas: criação (201), leitura (200), atualização (200) e exclusão (204); filtro e seleção de colunas exercitados. Build Angular passou antes dos ajustes finais de responsividade/404; as alterações finais recompilaram no servidor de desenvolvimento sem erros, mas a execução de build de produção não foi concluída nesta verificação.
  - Segmento conectado a uma regra real: **Aniversariantes**, clientes ativos com e-mail e mês de aniversário igual ao mês atual. Outros segmentos ainda não estão disponíveis para campanha porque não há regra de público validada para eles.
  - Envio ao publicar usa a integração SMTP existente e requer confirmação explícita. Não foi disparado: não havia destinatários elegíveis (contagem 0) e o envio poderia alcançar clientes reais. A validação positiva de envio continua pendente; WhatsApp e agendamento aparecem como “Em breve”.
  - Teste CRUD não enviou e-mail. Um template temporário de teste foi inativado e mantido no histórico; não permanece ativo nem listado.
- JasperReports: **NÃO APLICÁVEL** — as referências não mostram impressão, relatório ou PDF.

## CRM — Oportunidades

- Referências inventariadas em CRM/02 — Oportunidades: `01 - Oportunidades.png`, `01.1 - Oportunidades.png` e `01.2 - Oportunidades.png`, analisadas em um lote de 3. As imagens mostram o painel dos cinco segmentos e o menu de categorias aberto; nenhum PDF/JPG/JPEG encontrado. Originais preservados.
- **IMPLEMENTADO**: painel visual com busca, popover de categoria, cinco cartões e ação “Ver lista”; valores e listas vêm da API com isolamento do tenant. A ação de comunicação abre a criação de campanha já no segmento escolhido, com envio somente após confirmação explícita.
- Regras conectadas: aniversário no mês atual; última venda ou O.S. há mais de 180 dias; revisão nos próximos 30 dias ou quilometragem alcançada; e agendamentos futuros vinculados a veículo. Os prazos de 180/30 dias foram adotados por inferência, pois as imagens não especificam esses intervalos.
- Playwright autenticado, empresa 12: resumo e listas dos cinco públicos responderam HTTP 200; os filtros retornaram os cartões esperados; a navegação do cartão “Vendas sem movimento” abriu campanha com o público correspondente. A comparação em 1918×929 conferiu posição/dimensões do título, filtros e cartões e o menu aberto; conteúdo acompanha as referências. O shell/identidade do sistema difere da marca Ultracar mostrada nas capturas.
- A empresa ativa não tem destinatários elegíveis nesses cinco segmentos. A tentativa autorizada de criar um cliente sintético `TESTE_MVP_` para exercitar uma lista com linha recebeu HTTP 403 (`CLIENTE_CRIAR`); nenhum registro foi criado e a permissão não foi contornada. Assim, os endpoints de lista foram exercitados, mas leitura com linha de dados continua pendente. Não houve envio SMTP.
- CRUD da tela de oportunidades: **NÃO APLICÁVEL** — painel de consulta/segmentação; criação de campanha pertence à tela Campanhas. PostgreSQL local confirmado em `localhost:5434/nerisys`, Flyway v359 atualizado, sem migration necessária. Build Angular e compilação Maven aprovados; o dev server recompilou as alterações finais.
- JasperReports: **NÃO APLICÁVEL** — as referências não mostram impressão, relatório ou PDF.

## Venda direta

- Referências: 23 PNG processados em lotes de até 3 e 3 PDFs de saída (A4, bobina e termo LGPD); originais preservados. Capturas autenticadas e comprovantes gerados estão em `FrontEnd/playwright/artifacts/`.
- **EM EXECUÇÃO** — lista `/pdv/listar-vendas`, detalhe `/pdv/detalhe-venda/:id`, lançamento `/pdv/venda-balcao` e indicadores `/pdv/indicadores` estão conectados ao backend. A lista abre o detalhe ao clicar na linha; edição é permitida no rascunho. O detalhe oferece autorização e cancelamento com confirmação, abas Geral/Nota fiscal/Financeiro e menu com os três formatos de impressão.
- Ciclo de negócio: rascunho cria/edita sem efeitos colaterais; autorização valida e baixa estoque dentro de transação, cria título financeiro e bloqueia simultaneidade por estoque/produto; cancelamento preserva a venda e o título, estorna estoque e cancela o título. Exclusão física não se aplica à venda: a operação de domínio é cancelar/estornar.
- Playwright autenticado: CREATE da venda `17`/`VD-16B28B9C750F4239`, READ após recarga, UPDATE de quantidade 1→2, autorização HTTP 200 e cancelamento HTTP 200 com persistência após recarga. O produto sintético `TESTE_MVP_VENDA_DIRETA_1794520787640` (ID 11) manteve saldo 5 após o estorno; título associado ficou `CANCELADO`. Estoque e financeiro conferidos pelas APIs autenticadas.
- JasperReports: endpoints de venda A4, bobina 58 mm e termo LGPD retornaram PDFs `%PDF` por ações reais do menu. A listagem usa relatório Jasper com escopo da empresa e apenas vendas diretas. PDFs e renders estão em `FrontEnd/playwright/artifacts/vendadireta-{a4,bobina,termo-lgpd}.{pdf,png}`. Comparação com os três PDFs referência realizada; ainda há diferenças de conteúdo/alinhamento, sobretudo com venda sem cliente.
- Flyway: migrations aditivas V362 (ciclo de autorização) e V363 (título sem cliente para venda de balcão) aplicadas; PostgreSQL local `localhost:5434/nerisys` validou 343 migrations e permaneceu na versão 363.
- Compilação principal: `mvn compile -DskipTests`, `mvn test-compile` e `yarn build --no-progress` concluídos com sucesso; o servidor Angular também recompilou a última alteração da lista. Foram atualizados apenas mocks nos construtores dos testes existentes de Comunicação/Pesquisas para acompanhar dependências já injetadas nos serviços; nenhum teste foi removido. `mvn test` executou 271 casos e falhou com 4 asserts em testes preexistentes de Comunicação/Pesquisas e 60 erros, majoritariamente por Docker/Testcontainers indisponível e contextos Spring de testes incompletos.
- Visual: listagem real comparada com `01 - Venda direta.png`; PDFs renderizados e comparados com cada referência. **PENDENTE** corrigir diferenças visuais restantes e confirmar todas as telas/formulários restantes contra a captura em navegador. Não declarar `VALIDADO MVP` até essa revisão e resolução/triagem das falhas da suíte Maven.
- CREATE: **APROVADO**. READ: **APROVADO**. UPDATE: **APROVADO**. Cancelamento/estorno: **APROVADO**. DELETE físico: **NÃO APLICÁVEL**. Jasper: **PDFs válidos, fidelidade visual parcial**. Status global: **PARCIAL / NÃO VALIDADO**.

## Checklist

- Referências inventariadas em `C:\Users\alexa\OneDrive\Documentos\sistemas telas\Ultracar NeriTech\ultra new\07 - Orçamentos e Serviços\01 - Checklist`: 28 PNG analisados em lotes de até 3 e 1 PDF A4 (checklist em branco). Originais preservados. Foram identificados os fluxos de inspeção de veículos, compartilhamento/autorização, gestão de templates personalizados e personalização/impressão do checklist em branco.
- **EM EXECUÇÃO — implementação parcial**: listagem de veículos/inspeções e templates conectada a endpoints reais; criação da inspeção copia os itens do template, registra prioridade/peça/serviço e mantém snapshot; drawer permite marcar OK/Não OK, observação, anexar imagem, compartilhar link, receber decisão/assinatura do cliente e fechar sem registro ou criando O.S. (diagnóstico). Link público está no PortalCliente. A pesquisa Fraga/UltraVision não está configurada e usa apenas veículos já cadastrados.
- Templates: busca, tipo detalhado, edição ao clicar/Enter na linha, exclusão por lixeira/confirmador global; item editável com prioridade e associações tenant-safe a produtos/serviços. Teste Playwright autenticado realizou CREATE/READ/UPDATE/DELETE do template e inclusão/leitura do item usando `TESTE_MVP_CHECKLIST_`; **passou** e o `afterEach` removeu os fixtures. Consulta PostgreSQL confirmou zero fixtures restantes.
- Inspeções: endpoints tenant-safe para veículo, lista/detalhe, itens, evidências, link de 24h, resposta pública e fechamento; integração externa Fraga não foi simulada. Não foi criado fixture de inspeção porque o domínio não oferece exclusão segura de registro/auditoria; ciclo completo ainda requer teste com veículo apropriado.
- Flyway V364 **APLICADA** em `localhost:5434/nerisys` (PostgreSQL 15.4), versão 363→364; migration aditiva inclui tabelas normalizadas de inspeção/evidência e vínculos compostos de empresa. Inicialização Spring/JPA **APROVADA**. Foi corrigida a divergência histórica `empresa_id` (veículos) / `id_empresa` (checklist) com base no schema real.
- JasperReports: endpoint autenticado gerou PDF A4 de uma página; Playwright confirmou `application/pdf`, download e nome do arquivo. PDF renderizado em `FrontEnd/playwright/artifacts/checklist-em-branco-gerado.png`; comparação com a referência foi feita visualmente e permanece parcial (silhueta simples, campos de personalização não expostos na tela).
- Portal: `npm run typecheck` e `npm run build` **APROVADOS**. Rota pública dinâmica responde HTTP 200 e a API proxy devolve HTTP 400 para token fictício inválido, sem exigir cabeçalho de tenant. Resposta válida do cliente ainda não foi exercitada porque não houve inspeção real compartilhada.
- Angular: build de desenvolvimento após a última alteração **APROVADO**; teste Playwright autenticado da central e download Jasper **APROVADOS**, sem erros de execução; captura em `FrontEnd/playwright/artifacts/checklist-central-smoke.png`.
- Comparação visual pixel a pixel: **PENDENTE**. Captura autenticada foi revisada e o PDF conferido contra a referência, mas ainda há diferenças e não se declara fidelidade exata. CREATE/READ/UPDATE/DELETE de templates/itens: **APROVADOS** no fixture Playwright; CRUD do ciclo completo de inspeção: **PENDENTE**. Jasper: PDF válido, visual parcial. Integração Fraga: indisponível neste ambiente.
- **Validação MVP: PARCIAL / NÃO CONCLUÍDA** — faltam teste do ciclo de inspeção com veículo de teste, resposta cliente com link válido, personalização persistida do PDF, integração Fraga e comparação visual final.

## Diagnóstico

- Referências inventariadas em `C:\Users\alexa\OneDrive\Documentos\sistemas telas\Ultracar NeriTech\ultra new\07 - Orçamentos e Serviços\02 - Diagnostico`: 30 PNG analisados em lotes de até 3 e dois PDFs (relatório de diagnóstico e checklist do veículo). Originais preservados.
- **EM EXECUÇÃO — implementação parcial**: lista, busca/filtros de data, seleção de colunas, acesso ao detalhe pela linha (teclado incluído), exclusão pela lixeira com confirmação, drawer de cadastro/edição, seleção de veículo/peças e detalhe conectados à API real. A edição do detalhe abre o mesmo drawer.
- Backend CRUD foi adaptado para criar diagnóstico antes da O.S., com escopo por empresa, validação do veículo dentro do tenant e consultas/alterações/exclusões tenant-safe. Corrigido o mapeamento JPA para aceitar `ordem_servico_id` e `problema_identificado` nulos, conforme a migration e o fluxo das referências.
- Migration aditiva V361 aplicada ao PostgreSQL local `localhost:5434/nerisys`, após validação das tabelas existentes e preservação de diagnósticos legados sem empresa atribuível; Flyway passou de v360 para v361. A entidade permite `empresa_id` legado nulo, enquanto novos registros recebem a empresa autenticada.
- Relatório Jasper integrado ao detalhe pela API `/v1/relatorios/diagnostico/{id}` com consulta limitada ao tenant e PDF A4 baseado na referência `01 - Diagnostico.pdf`; botão **Baixar PDF** na tela. Campos ausentes agora usam traço/“Não informado”, sem imprimir `null`.
- Validação atual: `mvn -Dtest=DiagnosticoJasperTemplateTest test` **APROVADO**; `yarn ng build --configuration development` **APROVADO**; Playwright autenticado `diagnostico-crud.spec.ts` **APROVADO** (CREATE/READ/UPDATE/DELETE, download PDF HTTP 200/application/pdf e confirmação de limpeza do fixture sintético). O PDF renderizado foi revisto: uma página A4, estrutura semelhante à referência; comparação visual exata ainda pendente.
- Testes usaram apenas cliente e veículo com prefixo `TESTE_MVP_` em banco local PostgreSQL `localhost:5434/nerisys`; fixtures removidas ao final. Migration V361 já aplicada no ambiente local; nenhuma migration foi criada nesta retomada.
- Capturas autenticadas da lista e drawer revisadas; lista vazia para o tenant de teste. Corrigidos estados de carregamento OnPush e duplicação de toast/confirmação.
- **Validação MVP: PARCIAL / NÃO CONCLUÍDA** — permanecem pendentes as etapas completas de danos/fotos/observações/acessórios/serviços, envio/compartilhamento por e-mail e WhatsApp, checklist Jasper equivalente ao PDF de três páginas, geração segura de O.S. com consentimento LGPD e comparação visual final. Não alegar fidelidade pixel a pixel.
- JasperReports: **PENDENTE** — PDFs de referência analisados, mas não há templates/endpoint Jasper específicos integrados a dados persistidos.
- **Validação MVP: PENDENTE** — faltam recursos do checklist/relatórios, comparação real via Playwright e CRUD autenticado; não declarar conclusão até remover esses bloqueios.

## Orçamento

- Referências localizadas no diretório C:\Users\alexa\OneDrive\Documentos\sistemas telas\Ultracar NeriTech\ultra new\07 - Orçamentos e Serviços\03 - Orçamento: 29 PNG inspecionados em lotes de até 3 e PDF A4 de duas páginas. Referências cobrem a listagem, wizard (cliente/veículo, diagnóstico, serviços, peças e revisão), itens de catálogo/avulsos, compartilhamento por link/WhatsApp/PDF, resposta pública do cliente e finalização em O.S.
- Rotas/componentes: /orcamento/orcamento (OrcamentoComponent), /orcamento/cadastro-orcamento e /orcamento/cadastro-orcamento/:id (CadastroPropostaComponent), /proposta/:token (PropostaPublicaComponent); API /v1/propostas-orcamento e PDF /v1/propostas-orcamento/{id}/pdf.
- **EM EXECUÇÃO — funcionalidade principal implementada; NÃO VALIDADO MVP.** A lista chama a API tenant-scoped, oferece busca/filtro/colunas/paginação, abre registros editáveis pela linha e mostra lixeira apenas em rascunhos, com confirmação. A primeira etapa identifica a empresa ativa e localiza veículo por placa/chassi no cadastro tenant-scoped, preenchendo o cliente vinculado. O cadastro tem cinco etapas, busca no catálogo de serviços, inclusão de serviços e peças vinculados/avulsos e itens persistidos; a página pública aceita decisão do cliente por token; propostas aprovadas podem gerar O.S. A API gera PDF Jasper.
- Backend Maven mvn -q -DskipTests compile: **APROVADO** em 13/11/2026.
- Teste Maven OrcamentoHttpContractIntegrationTest: **BLOQUEADO PELO EXECUTOR** antes de iniciar o teste; Testcontainers não encontrou Docker. Não foi contornado nem marcado como aprovado. O fluxo autenticado no Playwright permanece aprovado contra a aplicação local.
- Frontend npx ng build ng-matero --configuration development: **APROVADO** em 13/11/2026 (103 s; avisos de bundle/browser-baseline não impediram build).
- CREATE/READ/UPDATE/DELETE: **APROVADOS** no Playwright autenticado — proposta criada no wizard, recuperada após voltar à lista, quantidade alterada e total confirmado, PDF retornado HTTP 200/application/pdf, e rascunho excluído pela lixeira (204; GET subsequente 404). Dependências de teste removidas quando seguro. Capturas: FrontEnd/playwright/artifacts/orcamento-lista-autenticada.png e FrontEnd/playwright/artifacts/orcamento-identificacao-autenticada.png.
- Fluxo principal público exercitado anteriormente na sessão com token real: proposta de teste enviada, cliente aprovou pela tela pública e a API finalizou em O.S. persistida (proposta id 12 → O.S. id 18, OS-A0230D7E-79A). Registro sintético foi mantido porque está vinculado a histórico aprovado/O.S.; não excluir. O PDF retornado pelo Jasper foi aberto/renderizado e confirmado com duas páginas A4, comparado estruturalmente com as duas páginas da referência.
- PostgreSQL local confirmado em localhost:5434/nerisys, PostgreSQL 15.4. Flyway V365__criar_propostas_de_orcamento_independentes.sql aplicada; schema em versão 365. A migration cria tabelas próprias normalizadas para propostas e itens. Teste autenticado utilizou a sessão Playwright existente; dependências sintéticas vinculadas não foram removidas quando o backend recusou exclusão por integridade.
- Comparação visual no navegador feita para listagem em 1440×1000 contra 01 - Orçamentos.png e primeira etapa contra 01.1 orçamentos.png. Estrutura de título, busca, filtros, cabeçalho da tabela, controle de expansão e colunas está próxima da referência. A captura contém o shell normal do sistema e os dados disponíveis diferem da referência; só há a proposta sintética aprovada/finalizada e não há massa de registros equivalente. A revisão visual completa, estado por estado, das 29 imagens após a implementação continua **PENDENTE**; a primeira etapa ainda não reproduz consulta por imagem/Ultra Vision, sem integração localizada no projeto, e o diagnóstico não oferece ditado/análise por IA das referências. Não alegar fidelidade pixel a pixel.
- Pendências para aprovação MVP: fazer comparação visual completa de todos os estados referenciados e corrigir divergências relevantes; exercitar na UI os estados de edição/envio/recusa/seleção de catálogo e ações complementares representados nas referências; avaliar as integrações ausentes de consulta por imagem, ditado e análise de diagnóstico; afirmar CRUD integrado e Jasper validados apenas para os percursos efetivamente exercitados acima. **Não marcar VALIDADO MVP** até cumprir e registrar essas verificações.

## Ordens de Serviço

- Referências inventariadas em `C:\Users\alexa\OneDrive\Documentos\sistemas telas\Ultracar NeriTech\ultra new\07 - Orçamentos e Serviços\04 - ordem serviço`: 66 PNG analisados individualmente em lotes de até 3 e 17 PDFs renderizados e inspecionados; originais preservados.
- Lotes abrangem listagem/cadastro/detalhes da O.S., itens, comissões, observações, e-mail, financeiro, pátio, ações e documentos; acompanhamento/calendário; indicadores; cinco importadores (SOMA, Cilia, AudatexWeb, I360, JSON); consulta de orçamentos migrados, CSV e relatório PDF. Os PDFs incluem relatórios de oficina/administrativo/custo, termos, inspeções e certificado GNV.
- **EM EXECUÇÃO — implementação parcial**: lista existente integrada ao endpoint tenant-scoped foi ajustada para exibir Nº OS, veículo, cliente, valor, situação, tipo, status, etiqueta e ações. O link do número abre os detalhes conforme a referência. Erros da API agora geram mensagem visível em vez de estado vazio silencioso. Campos sem valor no modelo atual (situação e etiqueta) permanecem `—`; abas de acompanhamento/indicadores/importação/migrados ainda não estão conectadas.
- Playwright reutilizou `FrontEnd/playwright/.auth/compras.json`, sem novo login. GET da lista autenticada da empresa 12 retornou HTTP 200 com dois registros preexistentes; nenhum deles foi alterado. Sem erros de página. Comparação feita entre a captura da lista e a referência: campos básicos estão na ordem esperada, mas faltam abas, filtros/seleção de colunas e funcionalidades complementares; comparação visual geral **PENDENTE**. Captura atual: `FrontEnd/playwright/artifacts/os-list-current.png`.
- `yarn ng build`: **APROVADO**; alertas de orçamento CSS são preexistentes e pertencem a outras telas. Nenhuma migration/schema alterado nesta etapa. Backend local está executando no perfil `prod`; a URL JDBC efetiva não foi confirmada, portanto não foram criados dados sintéticos nem executados CREATE/UPDATE/DELETE.
- Backend possui CRUD de O.S. e dois templates Jasper relacionados (`os.jrxml`, `ordem_servico.jrxml`), mas as 17 saídas não foram geradas e comparadas autenticadas; importação, acompanhamento, indicadores, GNV e demais relatórios ainda precisam de APIs/integrações comprovadas.
- Edição pela linha: **NÃO APLICÁVEL à lista conforme a referência** (o número abre detalhes e o menu de ações oferece edição). Exclusão pela lixeira: **NÃO APLICÁVEL conforme a referência** (a ação é um menu contextual; exclusão lógica/histórica precisa obedecer às regras do serviço). READ: **APROVADO** apenas para a listagem autenticada HTTP 200; READ detalhado e CRUD básico completo continuam pendentes. JasperReports: **PENDENTE**.
- **Validação MVP: PENDENTE** — implementação parcial, divergências visuais relevantes e falta de confirmação do banco de desenvolvimento impedem aprovar CRUD, persistência e relatórios.
