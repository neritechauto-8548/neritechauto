# Relatório final — Gerenciar clientes

**Data:** 02/12/2026
**Rota principal:** `/cliente/listar`
**Módulo:** Clientes
**Branch:** `neritech/master`
**Commit-base do ciclo documentado:** `0e6a0ab8`
**Último commit publicado antes do CLI-UI-006:** `d688794d`
**Parecer:** **PARCIALMENTE HOMOLOGADO — NO-GO para considerar a homologação integral concluída.**

## Resultado

Os fluxos exercitados usaram autenticação, backend Spring Boot e PostgreSQL DEV reais. Nesta retomada, os cenários focados de paginação/colunas, etiquetas, edição/remoção de contato local e cancelamento do rascunho passaram 2/2 cada (setup de login real + cenário), e a regressão completa `tests/04-clientes` passou 17/17 (login real + 16 cenários de produto), sem falhas, skips ou instabilidade. A execução completa confirmou CRUD PF/PJ, filtros e paginação (incluindo tipo de pessoa combinado com CNPJ), buscas/reordenação/restauração de colunas, endereço principal, contatos canônicos da empresa e usuário emissor nas etiquetas, além da recuperação de erro, categorias, isolamento entre empresas, histórico de OS, anexos, veículo, edição cadastral, contatos e endereços. Uma execução focada anterior observou uma resposta incoerente isolada ao editar contato; duas execuções focadas seguintes e as regressões completas passaram com verificações explícitas do formulário e do payload. A causa não foi reproduzida e permanece sob observação.

Na validação de CLI-UI-009, o teste focado passou 2/2 (incluindo login real) e a regressão completa `tests/04-clientes` passou 17/17 (setup de autenticação e 16 cenários de produto, sem falhas, ignorados ou instabilidade). A navegação consultou o endpoint DEV real autenticado e validou as métricas com estados controlados. O relatório revelou que `INATIVO` era contado também como `ATIVO`; o componente passou a comparar status normalizados por igualdade exata.

CLI-UI-013/014 e CLI-UI-018 também foram exercitados nesta sequência: a busca de categorias recuperou de uma falha 503 e a navegação para veículos foi validada com cliente sem veículo e com veículo vinculado, mantendo o filtro por cliente. O cleanup foi confirmado no PostgreSQL DEV.

O resultado permanece parcial porque o inventário inclui 224 controles: 200 têm ao menos um cenário executado (89,3%) e 24 ainda não têm evidência suficiente. A suíte cobre caminhos representativos, não valida individualmente todos os campos e fluxos solicitados.

## Funcionalidades e correções

- **CLI-UI-013/014 — pesquisa e carregamento de categorias:** o cenário CRUD existente valida GET inicial, filtro autenticado, conteúdo vindo do PostgreSQL DEV, alerta após falha 503 simulada e recuperação por nova consulta 200. O teste real de escrita limpa categoria e cliente em `finally`; a consulta posterior encontrou zero resíduos. Focado 2/2 e regressão 16/16. Combinações de acento/case e permissões sem ADMIN permanecem pendentes.
- **CLI-UI-009 — navegação para relatório de clientes:** a rota foi aberta pela tela Gerenciar clientes com sessão real; `GET /api/v1/relatorios/clientes-dados` retornou 200 com Bearer. O Playwright conferiu contagem total, estados e PF/PJ a partir do payload real acrescido de fixtures em memória, sem escrita. A comparação por igualdade exata corrige `Inativo` sendo somado como `Ativo`. Focado 2/2 e regressão 16/16.
- **CLI-UI-006 — retry da listagem:** validada a mensagem de erro transitório, o acionador `Tentar novamente` e o retorno bem-sucedido à listagem com uma nova requisição autenticada à API DEV. A resposta 503 foi injetada apenas na primeira leitura pelo teste; a segunda consulta real retornou 200.

- **Implementadas no produto nesta etapa:** importação CSV real na listagem de clientes; o botão de modelo foi separado do seletor de arquivo. O fluxo valida cabeçalho/campos, tem limites de 5 MB/500 linhas, loteia a gravação pela API autenticada e mostra erros por linha; os limites precisam de teste nos extremos. A camada do painel de etiquetas foi elevada acima do sidenav, os toggles receberam nomes acessíveis e salvar/fechar a personalização não fecha mais o diálogo pai. Nenhuma API ou migration mudou; a regra `V385` e o carregamento condicional de colunas foram mantidos.
- **Endereço e contatos da empresa nas etiquetas:** ativado `Colunas do endereço`; os endereços dos clientes visíveis são consultados pela API existente, com até cinco chamadas simultâneas. A tela escolhe o endereço principal, inclui seus campos na prévia e na impressão com escape HTML, persiste a configuração e bloqueia a impressão se a consulta falhar, com opção de retry. O cabeçalho usa todos os contatos canônicos da empresa retornados pela API autenticada, preserva a ordem e múltiplos telefones/e-mails, permite ocultar/exibir, persiste a escolha e escapa o texto. O teste chama a API DEV real e usa contatos sintéticos só na resposta do navegador. A opção de usuário emissor lê o perfil autenticado, persiste a escolha e o escapa no cabeçalho, sem incluir a data quando desativada. O nome real só aparece na asserção em memória; não foi incluído nas screenshots.
- **Melhorias de QA:** isolamento e limpeza de dados sintéticos em testes de escrita; cliente próprio para o teste de veículo; seletor de status e autocomplete alinhados aos rótulos visíveis; jornadas de edição, contatos, endereços e anexos pela tela; screenshots preservadas em `evidencias/`, incluindo `filtro-avancado-clientes-global.png`.
- **Retomada de colunas:** extensão do cenário de paginação existente para buscar opções e selecionadas, fechar o diálogo pelo X/máscara, manter aberto ao clicar no conteúdo, reordenar em ambas as direções, restaurar os padrões sem salvar e conferir persistência após reload. A primeira execução apontou uma expectativa invertida no teste; o snapshot mostrou a aplicação restaurando a ordem como solicitado e o teste foi corrigido.
- **CLI-UI-025–027 — fechamento do filtro avançado:** o clique na tela revelou que o cabeçalho fixo interceptava os controles superiores porque o drawer vivia dentro do contexto de empilhamento do conteúdo. O template foi movido para o overlay global CDK; agora preserva abertura e estado `aria-expanded`, mantém o drawer aberto em clique interno, fecha por Escape, X, Cancelar ou máscara e prende o foco. O cenário PJ existente cobre esses caminhos e segue verificando o filtro autenticado. Playwright focado 2/2 e regressão 17/17; evidência visual em `evidencias/filtro-avancado-clientes-global.png`. O residual sintético deixado pela primeira execução expirada foi removido por DELETE autenticado 204; consulta PostgreSQL retornou zero cliente e contato daquele marcador.
- **CLI-UI-028 — filtro por CPF/CNPJ:** o cenário PJ existente gera um CNPJ válido sintético, valida o documento pela API DEV, confirma sua persistência por GET autenticado, filtra pelo CNPJ pontuado e verifica um único resultado; busca por prefixo parcial retorna zero. O enriquecimento opcional da BrasilAPI foi interceptado para manter os testes no DEV. Cleanup verificado no PostgreSQL. Focado 2/2 e regressão completa 17/17. CPF, combinações adicionais e outros perfis seguem pendentes.
- **CLI-UI-030 — filtro por contato:** o cenário PJ existente pesquisa pelo trecho único do contato vinculado em caixa alta, verifica que o filtro autenticado retorna o cliente correto e que termo inexistente retorna zero. O backend compara o contato por subconsulta associada à empresa autenticada. Cleanup confirmado no PostgreSQL. Playwright focado 2/2 e regressão completa 17/17.
- **CLI-UI-031 — tipo de pessoa:** o filtro PJ combinado ao CNPJ persistido retornou somente o cliente correto; PF combinado ao mesmo documento retornou zero. A API real recebeu enum `tipoCliente` com Bearer e respondeu 200. Cleanup confirmou zero clientes, contatos e veículos sintéticos; teste focado 2/2 e regressão 17/17.
- **CLI-UI-032 — gênero e CLI-UI-036 — Resetar:** o cadastro PF feito pela tela persistiu gênero F; filtro feminino com busca única retornou o cliente e masculino retornou zero. Resetar removeu o parâmetro avançado `sexo` e manteve a busca simples. Playwright focado 2/2, GETs reais autenticados 200 e cleanup DEV confirmado.
- **CLI-UI-033/034 — filtro de placa:** veículo sintético ligado ao cliente foi criado pela tela; entrada em minúsculas virou maiúsculas e retornou o cliente correto pela API autenticada. Placa única inexistente retornou zero. Playwright focado 2/2, regressão completa posterior 17/17 e PostgreSQL confirmou cleanup.
- **CLI-UI-049 — fechar diálogo de categoria:** rascunho foi preenchido e fechado pelo X sem POST; o popover permaneceu disponível, e a reabertura permitiu salvar a categoria real. Focado 2/2, regressão completa 17/17; PostgreSQL confirmou zero categorias/clientes QA remanescentes.
- **CLI-UI-104 — cancelar edição do cliente no painel da OS:** o teste abriu uma OS DEV com cliente persistido, alterou o nome apenas no formulário e fechou pelo X. Não houve PUT; a leitura Bearer confirmou o nome original e o painel foi fechado. Focado 2/2 e regressão 17/17. Uma primeira tentativa falhou por fixture `info` ausente no teste; a assinatura foi corrigida antes das execuções aprovadas. Evidência visual em `evidencias/cliente-edicao-os-rascunho.png`; PostgreSQL confirmou zero cliente/endereço sintético residual.
- **CLI-UI-105 — alternar para Pessoa Física:** no formulário real, o cenário alternou PF→PJ→PF, validou o CNPJ incompleto pelo endpoint local autenticado (200, `data=false`), confirmou CPF selecionado, limpeza do CNPJ e nome preservado; o cadastro PF subsequente foi persistido e lido. Focado 2/2 e regressão completa 17/17. A primeira execução encontrou diferença do envelope padrão `data` na asserção; corrigida, e a regressão foi repetida com Angular/API gerenciados após a interrupção por um Angular não gerenciado. Evidência em `evidencias/cliente-pessoa-fisica-alternado.png`; PostgreSQL confirmou zero cliente/endereço/OS QA residual.
- **CLI-UI-108 — documento de identificação estrangeiro:** a tela aceitou um identificador sintético de 80 caracteres; `maxlength=80` foi conferido e o mesmo valor apareceu no POST autenticado e no GET posterior do PostgreSQL DEV. Focado 2/2, regressão 17/17 e cleanup confirmado. Formatos alternativos e comportamento acima do limite ainda não foram exercitados. Evidência em `evidencias/cliente-documento-estrangeiro-80.png`.
- **CLI-UI-113 — indicador fiscal PJ:** selecionar PJ definiu `CONTRIBUINTE_ICMS` por padrão; o cenário percorreu as três opções e persistiu `CONTRIBUINTE_ISENTO`, confirmado por POST e GET Bearer. Focado 2/2, regressão completa 17/17 e cleanup PostgreSQL confirmado. Evidência em `evidencias/cliente-pj-indicador-isencao.png`.
- **CLI-UI-120 — inscrição municipal PJ:** o campo aceitou exatamente 20 caracteres (`maxlength=20`); o POST autenticado e o GET do registro confirmaram o mesmo valor. Playwright focado 2/2 e regressão DEV `tests/04-clientes` 17/17; o PostgreSQL confirmou a remoção dos dados sintéticos. Formatos alternativos, campo vazio e tentativa acima do limite seguem pendentes. Evidência em `evidencias/cliente-inscricao-municipal-20.png`.
- **CLI-UI-121 — inscrição estadual PJ:** limite `maxlength=20` aceitou 20 caracteres; POST autenticado e GET confirmaram persistência. DTO (`@Size(max=20)`), mapper, entidade e coluna `cliente.inscricao_estadual varchar(20)` estão alinhados. Focado 2/2; regressão gerenciada 17/17 e cleanup confirmado. Campo vazio e tentativa acima do limite seguem pendentes; não foi inventada validação fiscal por UF ausente no contrato. Evidência em `evidencias/cliente-inscricao-estadual-20.png`.
- **CLI-UI-122 — número de apólice:** formulário limitou a entrada a 80 caracteres; POST autenticado e GET retornaram o mesmo valor. DTO (`@Size(max=80)`), mapper, entidade e coluna `cliente.numero_apolice varchar(80)` estão alinhados. Focado 2/2 e regressão DEV gerenciada 17/17; cleanup confirmado. Campo vazio, valor acima do limite e edição ainda pendentes. Evidência em `evidencias/cliente-numero-apolice-80.png`.
- **CLI-UI-127–137 — indicadores legais e autorização LGPD:** as opções Sim/Não dos quatro indicadores foram alternadas visualmente; o cadastro persistiu Sim e a edição persistiu Não via POST/PUT e GET autenticados. Autorização percorreu Sem decisão/Sim/Não; persistência `null`/`true`/`false` foi conferida em leituras após gravações. Focado 3/3 e regressão DEV gerenciada 17/17; cleanup confirmado. Nenhum envio de comunicação ou operação tributária real foi executado. Evidência em `evidencias/cliente-opcoes-legais-pj.png`.
- **CLI-UI-138–139 — editar/remover contato antes de salvar o cliente:** o cenário PJ existente alterou o nome de um contato no estado local, adicionou e removeu um segundo contato e confirmou ausência de POST/PUT/DELETE antes do cadastro. Depois do POST do cliente, exatamente um POST de contato retornou 201; GET autenticado confirmou apenas o contato editado, com o e-mail preservado. Focado 2/2, regressão DEV 17/17, cleanup PostgreSQL com zero cliente/contato/veículo QA residual. Evidência em `evidencias/cliente-contato-editado-removido.png`. Contatos já persistidos, limites, falhas e perfis não-admin permanecem pendentes.
- **CLI-UI-141 — cancelar o rascunho do cliente:** a primeira execução focada detectou que Cancelar fechava o `p-dialog`, mas a próxima abertura exibia o nome anterior. A causa era `CadastroCliente` permanecer montado dentro do diálogo oculto. A montagem agora depende de `isQuickFormOpen`, descartando o estado local ao fechar. O teste preencheu nome e contato, cancelou sem POST do cliente ou contato e confirmou o formulário vazio ao reabrir. Focado corrigido 2/2 e regressão DEV 17/17; cleanup PostgreSQL com zero cliente/contato/veículo QA residual. Uma primeira tentativa de regressão reutilizou Angular não gerenciado, perdeu a conexão e não foi contabilizada; com as portas livres, o runner iniciou serviços gerenciados e a regressão passou integralmente. Evidência: `crud.spec.ts:361-381`. Outros perfis e cancelamento no painel OS continuam nos controles correspondentes.
- **Produção alterada:** CSS global e template/componente Angular; sem alteração em backend, API ou migration.
- **Controles exercitados:** 200/224 (89,3%). **Parcial:** 0. **Sem evidência suficiente:** 24.

## Testes e banco

| Camada | Resultado |
|---|---|
| Playwright integrado focado | 2/2 passaram por cenário de etiquetas com setup real: endereço principal, contatos da empresa e usuário emissor |
| Playwright integrado focado em CLI-UI-013/014 | 2/2 passaram: login real + cenário; GET filtrado Bearer, erro 503 na resposta do navegador e recuperação 200; cleanup DEV confirmado |
| Playwright integrado focado em CLI-UI-018 | 2/2 passaram: login real + cenário; navegação filtrada sem veículo e com veículo, GETs Bearer 200, cleanup DEV confirmado |
| Playwright integrado focado em CLI-UI-025–027 | 2/2 passaram: login real + cenário; clique interno, Escape, X, Cancelar, máscara externa e aplicação do filtro; cliente/contato sintético removido e ausência confirmada no PostgreSQL DEV |
| Playwright integrado focado em CLI-UI-028 | 2/2 passaram: login real + cenário; CNPJ validado e persistido, filtro formatado Bearer com um resultado, prefixo parcial com zero e cleanup confirmado |
| Playwright integrado focado em CLI-UI-030 | 2/2 passaram: login real + cenário; filtro de contato em maiúsculas com resultado vinculado, termo inexistente com zero e cleanup confirmado |
| Playwright integrado focado em CLI-UI-031 | 2/2 passaram: login real + cenário; tipo PJ e CNPJ retornaram o cliente persistido; tipo PF com o mesmo documento retornou zero; cleanup confirmado |
| Playwright integrado focado em CLI-UI-032/036 | 2/2 passaram: login real + cenário; gênero F encontrou PF persistida, M retornou zero; Resetar retirou `sexo` e preservou `busca`; cleanup confirmado |
| Playwright integrado focado em CLI-UI-033/034 | 2/2 passaram: login real + cenário; placa em minúsculas normalizada, cliente com veículo vinculado retornou; placa inexistente deu zero; cleanup confirmado |
| Playwright integrado focado em CLI-UI-049 | 2/2 passaram: login real + cenário; X fechou sem POST, diálogo reabriu, salvamento real 201 e cleanup confirmado |
| Playwright integrado focado em CLI-UI-104 | 2/2 passaram após corrigir a fixture do próprio teste: login real + cenário; X fechou o painel da OS sem PUT; GET Bearer confirmou nome original e cleanup PostgreSQL confirmado |
| Playwright integrado focado em CLI-UI-105 | 2/2 passaram após alinhar a asserção ao envelope `data`: login real + cenário; alternância PJ→PF limpou CNPJ, preservou nome, validação autenticada 200/false; cleanup confirmado |
| Playwright integrado focado em CLI-UI-108 | 2/2 passaram: login real + cenário; documento estrangeiro com 80 caracteres enviado no POST e recuperado no GET autenticado; cleanup confirmado |
| Playwright integrado focado em CLI-UI-113 | 2/2 passaram: login real + cenário; default `CONTRIBUINTE_ICMS`, as três opções selecionadas e `CONTRIBUINTE_ISENTO` persistido no POST/GET; cleanup confirmado |
| Playwright integrado focado em CLI-UI-120 | 2/2 passaram: login real + cenário; inscrição municipal com 20 caracteres (`maxlength=20`) confirmada no POST/GET; cleanup PostgreSQL confirmado |
| Playwright integrado focado em CLI-UI-121 | 2/2 passaram: login real + cenário; inscrição estadual com 20 caracteres (`maxlength=20`) confirmada no POST/GET; cleanup PostgreSQL confirmado |
| Playwright integrado focado em CLI-UI-122 | 2/2 passaram: login real + cenário; número de apólice com 80 caracteres (`maxlength=80`) confirmado no POST/GET; cleanup PostgreSQL confirmado |
| Playwright integrado focado em CLI-UI-127–137 | 3/3 passaram: login real + cadastro PJ + edição; estados legais alternados, autorização `null`/`true`/`false` persistida e cleanup PostgreSQL confirmado |
| Playwright integrado focado em CLI-UI-138–139 | 2/2 passaram: login real + cenário; editou/removeu contatos no rascunho, nenhuma escrita prematura, POST 201 e GET do contato editado após cadastro; cleanup DEV confirmado |
| Playwright integrado focado em CLI-UI-141 | 2/2 passaram: login real + cenário; Cancelar não gravou o rascunho, reabertura sem valores retidos; zero resíduos QA no PostgreSQL |
| Playwright integrado focado em CLI-UI-009 | 2/2 passaram: login real + navegação; API DEV 200 com Bearer e métricas conferidas com fixtures sem escrita |
| Playwright integrado focado no retry CLI-UI-006 | 2/2 passaram: setup com login real + cenário; GET inicial 503 controlado e retry Bearer real 200 |
| Playwright integrado em `tests/04-clientes` | Reexecução válida: 17/17 passaram, com login real e 16 cenários de produto (inclui CLI-UI-009, CLI-UI-013/014, CLI-UI-018, CLI-UI-025–034, CLI-UI-036, CLI-UI-049, CLI-UI-104/105/108/113/120/121); 0 falhos, 0 ignorados ou instáveis. A primeira tentativa após o foco CLI-UI-121 reutilizou Angular não gerenciado, perdeu a conexão e teve 16 falhas de conexão; após liberar as portas, backend e Angular DEV foram iniciados pelo runner e a regressão passou integralmente. |
| Playwright integrado após CLI-UI-141 | 17/17 passaram: setup de autenticação real + 16 cenários; incluiu cancelamento e descarte de estado no cadastro rápido; 0 falhos, skips ou instáveis; PostgreSQL sem resíduos de cliente/contato/veículo QA |
| Angular unitário do domínio de clientes | 21/21 passaram após a implementação do componente/template; o ajuste posterior de CSS foi exercitado pela regressão completa |
| Java unitário/integração PostgreSQL isolado | 44/44 passaram no checkpoint anterior; sem alteração backend nesta retomada |
| PostgreSQL Codex Cloud DEV | PostgreSQL 16.16, `127.0.0.1:5434/nerisys`, `public`, `SELECT 1` aprovado |
| Compilação Angular DEV | Servidor de desenvolvimento recompilou a aplicação para a regressão desta etapa; avisos preexistentes de `@import` Sass. |
| Flyway | 30 migrations validadas, versão 385, sem pendências |

Os relatórios HTML/JSON/JUnit e traces ficam em `FrontEnd/playwright-report/` e `FrontEnd/test-results/` no workspace e são ignorados pelo Git; screenshots das jornadas foram preservadas em `qa-referencias/clientes/evidencias/`, incluindo `filtro-avancado-clientes-global.png`. Sessões, credenciais e tokens não foram versionados.

## Segurança, privacidade e qualidade

- A API negou consulta e criação sem autenticação (401/403).
- A empresa QA B não leu o cliente da empresa A; a consulta por ID resultou em 404, a busca ficou vazia e o tenant adulterado não concedeu acesso.
- A exclusão de cliente referenciado por OS foi bloqueada com 409; a OS e endereço permaneceram após inativação.
- Upload/download do PDF via interface validou o nome e os bytes; MIME desconhecido e PDF com assinatura falsa foram rejeitados. A API anterior também validou `X-Content-Type-Options: nosniff`.
- Consulta após a regressão no PostgreSQL confirmou zero clientes/endereço sintéticos de etiquetas; paginação e CSV também terminaram sem registros dos prefixos QA desta execução. Os demais fluxos mantêm o cleanup `finally` validado em checkpoints anteriores.
- A viewport do formulário foi exercitada em 320, 375, 390, 768, 1024, 1280, 1440 e 1920 px. A checagem cobriu contenção do botão, não toda a interface em todas as dimensões.
- Acessibilidade completa, limites e falhas adicionais de anexos, permissões de perfis não administradores, auditoria/LGPD e performance ainda não foram homologadas. No teste de etiquetas, os três botões foram validados pela chamada de `window.print`; nenhum PDF foi salvo em arquivo.
- Serviços externos, envio de mensagens, pagamento e emissão fiscal não foram invocados.

## Pendências e decisão

Faltam 24 controles e validações adicionais de campos/perfis, falhas do serviço de mapa e clipboard, limites/falhas de anexos e CSV, PDF salvo/conteúdo completo de etiquetas, contatos do cliente nas etiquetas, ordenação crescente/decrescente da tabela, WCAG 2.2 AA, tolerância a falhas, concorrência/performance e integrações completas com CRM, atendimento, orçamento, vendas, financeiro e fiscal. Os controles `CLI-UI-025–034`, `CLI-UI-036`, `CLI-UI-049`, `CLI-UI-104`, `CLI-UI-105`, `CLI-UI-108`, `CLI-UI-113`, `CLI-UI-120`, `CLI-UI-121`, `CLI-UI-122` e `CLI-UI-127–142` foram exercitados; o próximo controle sem evidência suficiente é `CLI-UI-143` (`alternarCategoriasCliente()`).

**Classificação:** PARCIALMENTE HOMOLOGADO.
**Parecer:** **NO-GO** para afirmar que todos os critérios de homologação integral foram atendidos. O avanço para HML deve ocorrer após fechar a matriz e validar os perfis/fluxos pendentes; HML e integrações externas não foram acessados nesta rodada.

## Arquivos modificados nesta rodada

- `FrontEnd/src/app/routes/relatorios/relatorio-clientes/relatorio-clientes.ts`
- `FrontEnd/src/app/routes/cliente/cliente/cliente.ts`
- `FrontEnd/src/app/routes/cliente/cliente/cliente.html`
- `FrontEnd/src/app/routes/cliente/cliente/cliente.scss`
- `FrontEnd/tests/04-clientes/gerenciar-clientes/crud.spec.ts`
- `FrontEnd/tests/04-clientes/veiculos-historico/veiculos.spec.ts`
- `qa-referencias/clientes/inventario-controles-retomada.csv`
- `qa-referencias/clientes/matriz-homologacao-2026-12-02.md`
- `qa-referencias/clientes/checkpoint-2026-12-02.md`
- `qa-referencias/clientes/relatorio-final-2026-12-02.md`
- `qa-referencias/clientes/evidencias/etiquetas-clientes-configuradas.png`
- Perfil `/usuarios/me` validado no teste de emissão; nome real omitido das capturas para preservar a identidade.
- `qa-referencias/clientes/evidencias/etiquetas-clientes-contatos-empresa.png`
