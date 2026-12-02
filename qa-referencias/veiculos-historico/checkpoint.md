# Veículos e histórico — checkpoint DEV

Data: 02/12/2026. Branch: `neritech/master`. Base: `68ab4079`.

Parecer: **PARCIAL / NÃO HOMOLOGADO**. O inventário abaixo é inicial, não representa contagem completa dos controles da tela. Não havia checkpoint específico anterior; a evidência de clientes e a spec existente foram reutilizadas.

| Controle | Aceite e resultado esperado | Resultado observado e evidência | Status |
|---|---|---|---|
| VH-01 CRUD e vínculo | Cadastro, pesquisa, edição e exclusão do veículo vinculado ao cliente persistem e são refletidos na interface | Login real + cenário Playwright `tests/04-clientes/veiculos-historico/veiculos.spec.ts` 2/2; cadastro, pesquisa, edição, exclusão e retorno à lista passaram no DEV | APROVADO |
| VH-02 Histórico vazio | Buscar placa cadastrada, abrir detalhe e mostrar ausência de passagens quando não existem OS | Mesmo cenário ampliado 2/2; pesquisa e detalhe exibiram estado vazio | APROVADO |
| VH-03 Histórico com OS | Dados e filtros das passagens reais correspondem às OS vinculadas | OS QA autorizada com status nulo foi lida na API e exibida ao incluir autorizadas; busca por número e ausência de resultado passaram na API e UI; teste focado 2/2. Consulta no PostgreSQL isolado cobriu OS fechada, autorizada e aberta, busca e contagem paginada; ainda falta fluxo visual com OS fechada e outros filtros | PENDENTE |
| VH-04 Permissões e isolamento | Operações respeitam permissões por perfil e tenant no frontend e backend | Perfil com leitura de clientes sem veículo recebeu 403 em quatro endpoints e na rota; perfil com visualização de veículo recebeu acesso ao histórico. Empresa QA 02 recebeu 404 no detalhe, ordens e PDF de veículo QA 01 e mensagem na UI. Faltam outros perfis e operações | PENDENTE |
| VH-05 Relatórios | Filtros e conteúdo do PDF correspondem às passagens persistidas | PDF autenticado contém número da OS; `Total OS` aparece com valores habilitados e não aparece com valores desabilitados. Jasper geral retornou PDF com número da OS e estado sem itens após correções; faltam demais filtros, itens e OS fechadas | PENDENTE |
| VH-06 Acessibilidade e responsividade | Teclado, nomes, contraste, reflow e tecnologias assistivas nos estados aplicáveis | Cadastro teve botão de salvar medido em 320/768/1440 px; revisão integral não executada | PENDENTE |
| VH-07 Campos, filtros e exceções | Campos e regras, limites, filtros e falhas relevantes têm critérios e evidências próprios | Inventário e validações adicionais por concluir; testes unitários existentes não foram reexecutados nesta rodada | PENDENTE |

PostgreSQL DEV 16.16 respondeu `SELECT 1`; 30 migrations Flyway até V385. Backend e Angular iniciados pelos scripts existentes; Playwright usou login real. O teste atualizado passou 2/2 em 35,8 s (129 s incluindo startup), sem falhas, skips ou instabilidade. A limpeza foi executada pelo `finally` do cenário. Sem HML/PRD e sem migração nova. Uma tentativa anterior foi interrompida pelo health check enquanto a porta Angular estava ocupada; não foi contada como teste executado.

Aplicabilidade das 42 seções: 01–16, 18–32, 35–42 são referências aplicáveis conforme critérios da tela; 17 aplica-se somente a dependências diretas (cliente e OS); 33, teste de carga, não é aplicável sem SLO ou mudança de desempenho; 34, disponibilidade de terceiros, não é aplicável à jornada interna executada. Itens não aplicáveis não constituem aprovação. Próximo passo: inventariar os campos e ações da listagem, cadastro e histórico; priorizar histórico com OS persistida, permissões/tenant e PDF, executando focos existentes e complementando lacunas.

## Retomada — histórico com OS autorizada

O teste criou uma OS sintética com cliente e veículo no DEV e a autorizou pela API real. A regra operacional impede excluir OS autorizada (HTTP 409), portanto a fixture foi preservada: OS `65` (`QA-HV-mx6jgieu`), cliente `2647`, veículo `165`. Não alterar nem excluir diretamente dados protegidos; o teste direcionado consulta essa fixture existente e não gera novas ordens. A dependência desses IDs é específica deste banco DEV e exige provisionamento equivalente se o ambiente mudar.

O teste encontrou que uma OS autorizada com status nulo era omitida do histórico: a associação implícita ao status gerava junção interna. `OrdemServicoRepository.historicoPorVeiculo` agora usa junção externa explícita tanto na consulta quanto na contagem. Build Maven com testes pulados passou; Playwright focado de leitura passou **2/2** em 15,1 s (99 s com startup). Verificou que a OS não aparece na consulta de fechadas, aparece na consulta com autorizadas e na UI, e que o relatório autenticado retorna PDF. Os detalhes do conteúdo do PDF e outros estados seguem pendentes.

A primeira tentativa terminou falha porque a limpeza recebeu 409, e a segunda reproduziu a ausência da OS (1 aprovado, 1 falho). Nenhuma dessas tentativas conta como aprovação. Próximo passo: validar OS fechada, filtros e conteúdo do PDF com dados QA adequados, segurança/tenant e acessibilidade. A homologação permanece parcial.

## Retomada — busca e conteúdo do PDF

O cenário de leitura da fixture DEV preservada foi ampliado sem nova escrita: busca por número e termo inexistente verificadas na API e UI; PDF autenticado extraído com `pdftotext` confirmou o número da OS e a presença/ausência de `Total OS` conforme a opção de valores. Playwright focado **2/2**, 16,6 s de suíte e 102 s com startup; PostgreSQL DEV respondeu, Flyway 30 migrations/V385. `pdftotext` precisa estar disponível no executor para repetir esse teste. Sem mudança no produto nem regressão integral nesta etapa. VH-03 e VH-05 permanecem pendentes pelos cenários ainda ausentes. Próximo foco: permissões/isolamento e OS fechada; manter fixture autorizada existente.

## Retomada — permissão e isolamento do histórico

A spec de permissões existente foi ampliada: usuário sintético com somente leitura de clientes recebeu 403 em listagem, detalhe, ordens e PDF do histórico e foi redirecionado pela rota; com permissão de visualização de veículos, abriu a rota e leu detalhe e ordens. Playwright focado **2/2**, 70 s de suíte e 151 s com startup. O grupo/usuário QA foi tratado pelo cleanup já existente.

Login real na empresa QA 02: detalhe, ordens e PDF da fixture de veículo QA 01 retornaram 404, e a página exibiu que o veículo não foi encontrado na empresa. Foco **2/2**, 16,4 s (100 s com startup). Uma primeira execução recebeu os 404 esperados mas falhou no seletor por haver toast e alerta de página; seletor restringido e retestado. Uma tentativa intermediária falhou no setup com serviço encerrando e não contou como aprovação. Este teste depende da fixture DEV identificada acima; não garante outros perfis e cenários, portanto VH-04 permanece pendente. Nenhum código de produto foi alterado; não houve regressão completa nesta etapa.

Próximos controles: OS fechada, filtros e conteúdo do PDF; inventário de campos, falhas e acessibilidade. Parecer permanece parcial.

## Retomada — continuidade v1.3.1, OS e Jasper

Skill v1.3.1 publicada em `296aff3f`, reforçando avanço automático após checkpoints e limite de três tentativas distintas. Angular direcionado 19/19; backend selecionado 17/17 (PostgreSQL efêmero), 64 s. Novo teste PostgreSQL isolado passou 1/1: consulta diferenciou fechada, autorizada com status nulo e aberta, busca por relato, contagem paginada e empresa diferente. Dados desse teste têm rollback transacional.

Existem dois relatórios diferentes: a tela de histórico usa OpenPDF em `/v1/historicos-veiculos/relatorio`; `/v1/relatorios/historico-veiculos/pdf` usa JasperReports. O foco Jasper revelou HTTP 500 por ordem inválida de `pageFooter`/`summary` no JRXML; corrigido. Reteste revelou número da OS truncado e `null` em itens vazios; template ajustado. Último foco DEV passou 2/2 em 18,2 s (103 s com startup): PDF Jasper retornou 200, assinatura válida, número inteiro, “Sem itens cadastrados” e nenhum texto `null`. As tentativas anteriores falhas não contam como aprovação. Os dados e filtros adicionais, OS fechada na UI e fluxo de serviços permanecem pendentes.

## Retomada — acessibilidade e inventário de ações

Axe WCAG A/AA, com `target-size` habilitado, identificou contraste insuficiente no detalhe e na listagem de histórico. As cores de texto identificadas foram corrigidas; o foco Playwright passou **2/2** em 25,9 s (112 s com startup), com quatro scans sem violações: listagem e detalhe, temas claro e escuro. Duas execuções anteriores não contam como aprovadas: uma esperou o título do shell antes da página; outra identificou os contrastes. Isso não constitui auditoria WCAG completa: teclado de todos os diálogos, reflow real e leitor de tela seguem pendentes.

A engenharia reversa identificou os seguintes grupos adicionais, que ainda exigem critérios individuais e evidências conforme aplicabilidade:

| Grupo | Ações/campos identificados | Situação |
|---|---|---|
| Listagem de veículos | Pesquisa, ordenação, filtros, reset, paginação, relatório e retry | CRUD e pesquisa básica já exercitados; demais combinações pendentes |
| Cadastro/edição | Cliente, busca por placa/chassi, modo manual/FIPE, marca/modelo/ano, foto, acessórios, salvar/cancelar e exclusão | Cadastro/edição básicos exercitados; limites, cancelamento, foto, acessórios, FIPE e falhas pendentes |
| Histórico da listagem | Pesquisa, ordenação, filtro, carregar mais, colunas, relatório e recuperação | Busca e detalhe básicos exercitados; paginação, colunas, ordenação e erros pendentes |
| Detalhe de histórico | Busca, status fechado/autorizado, ordenação, carregar mais, imprimir e abrir OS | Autorizada e busca exercitadas; fechamento real, paginação, impressão e abertura de OS pendentes |
| Segurança | Leitura por perfil, negação e separação entre empresas | Perfis e consulta entre duas empresas parcialmente exercitados; restante pendente |

A seleção dos controles não inclui disponibilidade externa FIPE em produção; falhas e recuperação da integração que afetam o formulário DEV permanecem aplicáveis. O quadro inicial VH-01–VH-07 ainda agrega critérios e não é uma contagem final de homologação. A próxima etapa deve desdobrar esses grupos por objetivo e comprovar os controles independentes sem duplicar evidência.

## Retomada — ordenação e limites de paginação

O foco existente passou **2/2** em 25,8 s (112 s incluindo startup). Para a fixture DEV, as opções `AZ`, `ZA` e `PLACA` retornaram a linha esperada por API e pela seleção na UI; página negativa, tamanho zero e tamanho 101 foram rejeitados com HTTP 400. O teste utiliza uma busca que retorna uma única linha: não demonstra a ordem relativa de múltiplos registros nem o botão Carregar mais, que continuam pendentes. Nenhuma escrita de dados ou código de produto nesta etapa.

## Retomada — filtro e colunas do histórico

Cenário DEV existente passou **2/2** em 25,7 s (116 s com startup). O filtro avançado resetou busca e ordenação para `AZ`; no diálogo de colunas, Cliente permaneceu obrigatória, Placa pôde ser removida, a seleção sobreviveu ao reload e Restaurar padrão devolveu as duas colunas. O teste restaurou a preferência prévia no `finally`. Não houve alteração de produto nem nova gravação no banco.

## Retomada — recuperação e teclado

Com uma resposta 503 simulada apenas na primeira leitura, a listagem exibiu erro e `Tentar novamente` recuperou a resposta real HTTP 200. Os diálogos Filtro, Colunas e Relatórios abriram com `aria-modal=true` e fecharam por Escape. Playwright focado **2/2**, 15,2 s (106 s com startup). A primeira tentativa havia acionado o botão homônimo do menu global; o seletor foi limitado à página e retestado. O foco não comprova retorno de foco nem leitor de tela.

## Matriz por objetivo

A matriz inicial foi desdobrada em `matriz.csv`, com critérios, resultados, evidências e estados independentes. Ela é um inventário inicial dos comportamentos já identificados; não deve ser usada como percentual de cobertura da tela antes de concluir a engenharia reversa dos campos e estados. Mantidos os grupos VH-01–VH-07 deste checkpoint como histórico e referências aos controles correspondentes na matriz.

## Retomada — foco dos diálogos

O mesmo cenário foi ampliado para abrir os diálogos Filtro, Colunas e Relatórios por Enter e verificar o retorno do foco ao acionador após Escape. Playwright DEV focado **2/2**, 15,2 s (103 s com startup). Não houve mudança funcional; a navegação assistiva e outros estados continuam pendentes.

## Retomada — foto de veículo

A jornada CRUD existente recusou TXT pela interface, aceitou PNG sintético, enviou ao backend com HTTP 204 e leu a assinatura PNG pela API autenticada. Foco **2/2**, 35,4 s (119 s com startup); o veículo e cliente do cenário foram removidos e PostgreSQL retornou zero clientes de teste do prefixo fora da fixture autorizada preservada. A primeira tentativa esperava erroneamente HTTP 200 e falhou, embora o contrato do upload seja 204; asserção corrigida antes da rodada aprovada. Acessórios, outros limites e erros de upload permanecem pendentes.

## Retomada — limites e exclusão da foto

A API autenticada rejeitou PNG falso e arquivo de 5 MiB + 1 byte com 400, preservando a imagem válida anteriormente enviada; após excluir o veículo, a consulta da foto retornou 404. A jornada CRUD focada passou **2/2**, 33,7 s (115 s com startup). O controle de foto foi separado de acessórios na matriz por terem objetivos independentes; acessórios continuam pendentes.

## Retomada — acessórios, busca interna e quilometragem

Na mesma branch `neritech/master`, foram concluídos os focos já preparados: acessórios criados no catálogo DEV foram conferidos na UI com comentário e persistiram no detalhe do veículo; Playwright **2/2**, suíte 34 s e total 113 s. Busca interna por placa e chassi consultou os endpoints reais, detectou o mesmo veículo e bloqueou Salvar; **2/2**, suíte 16 s e total 96 s. Os dois cenários executaram a limpeza prevista.

Os testes unitários direcionados do cadastro passaram **8/8** em 20,56 s: placa Mercosul, quilometragem não negativa e justificativa para redução, checklist/limite de acessórios e liberação do formulário com mensagem quando FIPE retorna 503. O teste PostgreSQL isolado `VeiculoPostgresIntegrationTest#registraTransferenciaEQuilometragemSemApagarHistorico` passou **1/1** em 39,3 s: transferência e redução justificada foram persistidas; redução com justificativa em branco foi rejeitada e manteve odômetro e contagem do histórico. Esses resultados aprovam o controle VH-09B; VH-08, VH-10 e VH-11 continuam pendentes pelas lacunas indicadas na matriz.

## Retomada — ordenação e paginação de veículos

O teste criou 11 veículos sintéticos ligados a um cliente QA, consultou as duas páginas da API em ordem de placa e verificou pela UI os intervalos 1–10 e 11–11, a navegação Próxima/Anterior e a ordem estável. A limpeza autenticada de cada veículo e do cliente foi exigida no `finally` e passou. Playwright **2/2** incluindo setup de login real; cenário 7,5 s, suíte 19,3 s, startup + health 86 s, total 107 s. PostgreSQL 16.16 respondeu; Flyway: 30 migrations, versão V385. VH-07B agora está APROVADO. Sem alteração de código de produto ou execução de regressão geral.

## Estado consolidado e continuidade

Até este ponto, a matriz contém **25 controles**: 15 APROVADOS, 8 PENDENTES e 2 NÃO APLICÁVEIS. O parecer continua **PARCIAL / NÃO HOMOLOGADO**; não se calcula percentual de homologação integral. Próximos focos independentes: (1) revisar acessibilidade assistiva/reflow; (2) completar o inventário de limites dos campos; (3) concluir outros perfis de permissão e filtros/paginação de histórico onde houver fixtures seguras. Reutilizar os resultados de VH-01–VH-10 conforme o código coberto permanecer sem alteração.

Registro de dados preservados: permanece a fixture de OS autorizada `65` para veículo `165` e, de tentativa anterior documentada, o veículo sintético `171` / placa `QAV5499` com histórico. A exclusão de veículo com histórico é bloqueada pelo contrato; não remover esses dados por SQL. Nenhum teste desta rodada adicionou registros permanentes além da fixture de acessórios temporários, que foi removida.

## Retomada — formato de quilometragem e isolamento dos movimentos

O primeiro foco somente de leitura de QAV5499 falhou porque o pipe Angular mostrava `11,000 km` apesar de a interface e preferência estarem em português. A causa foi o locale padrão `en-US` do `DecimalPipe`. Os dois pontos da tela — listagem e histórico de quilometragem — agora declaram explicitamente `pt-BR`. O reteste real com login DEV conferiu os valores da API, apresentação de ambos os pontos e todos os eventos; Playwright **2/2**, cenário 4,2 s, suíte 15,1 s, startup + health 79 s, total 95 s. A tentativa inicial falha não foi contada como aprovação.

O teste PostgreSQL selecionado foi ampliado e retestado **1/1** em 37,7 s: a transferência e a quilometragem justificada ficam persistidas, uma redução sem justificativa deixa estado e histórico inalterados, e outro tenant recebe `EntityNotFoundException` ao consultar os movimentos. A UI foi comparada com a mesma API e fixture DEV. VH-11 está APROVADO; não foi criada nem alterada fixture durante essa leitura.

Uma consulta somente de leitura encontrou no tenant QA apenas a OS autorizada existente, com status nulo, e nenhuma OS com status de encerramento. O fechamento executa processamento operacional/financeiro, e a regra do sistema bloqueia a exclusão de uma OS terminal. Por isso não foi criada uma ordem encerrada permanente para satisfazer o teste: VH-03B (histórico de OS fechada) e VH-05C (relatório com itens/filtros e OS fechada) foram marcados BLOQUEADO, com o motivo e a dependência de fixture QA registrados na matriz. Isso é bloqueio de dados de DEV, não uma aprovação.

## Estado atualizado

Matriz atual: **25 controles** — 16 APROVADOS, 5 PENDENTES, 2 BLOQUEADOS e 2 NÃO APLICÁVEIS. Pendentes: VH-03C, VH-04C, VH-06C, VH-08 e VH-10. Bloqueados: VH-03B e VH-05C, dependentes de fixture encerrada/itens que não existe no tenant QA. Parecer **PARCIAL / NÃO HOMOLOGADO**. Nenhuma regressão completa foi executada; os focos direcionados permaneceram verdes após as correções.

## Retomada — perfil de somente leitura e retentativa FIPE

O teste de perfil de acesso passou **2/2** (cenário 59,2 s; execução total 154 s com startup). Além do usuário sem permissão, um perfil com `VEICULO_VISUALIZAR` leu listagem e histórico, abriu a rota, e recebeu 403 em criação, edição e exclusão. O grupo temporário e entidades do cenário foram limpos. VH-04C agora está APROVADO.

A spec unitária de cadastro passou **9/9**: build direcionado 18,5 s, execução total 23,3 s. O teste de FIPE comprova erro 503 apresentado, flags de carregamento liberadas e uma segunda solicitação aceita pelo fluxo de acompanhamento; combinado ao E2E DEV **2/2** de busca interna real por placa/chassi, VH-10 está APROVADO. Não foi iniciada a importação externa para evitar alterações massivas no catálogo DEV.

A busca, filtros de status e contagem de OS já têm evidências na UI/PostgreSQL, mas existe somente uma OS no tenant QA. Não é possível provar paginação visual com um único registro; criar ordens autorizadas/encerradas deixaria dados históricos protegidos. VH-03C foi marcado BLOQUEADO pela dependência de dados; a mesma causa sustenta VH-03B e VH-05C.

## Checkpoint atual

Matriz: **25 controles** — 18 APROVADOS, 2 PENDENTES, 3 BLOQUEADOS e 2 NÃO APLICÁVEIS. Pendentes: VH-06C (reflow/tecnologias assistivas) e VH-08 (inventário dos demais campos e limites). Bloqueados: VH-03B, VH-03C e VH-05C (fixture OS/itens protegida ausente no DEV). Parecer continua **PARCIAL / NÃO HOMOLOGADO**. Não repetir os focos aprovados enquanto os respectivos componentes permanecerem inalterados. Próximo trabalho: completar verificação de reflow acessível e o inventário objetivo das restrições de cadastro; manter os bloqueios registrados e não criar movimentos financeiros apenas para gerar evidência.


## Retomada — limites de cadastro e persistência

O controle VH-08 foi fechado após completar o inventário das validações aplicáveis ao contrato do veículo. A suíte Angular direcionada já validada passou **10/10**. O novo `VeiculoRequestValidationTest` passou **2/2**: para os 23 limites escalares de texto e os três campos manuais, o validador aceita o valor no limite e rejeita limite + 1; também verifica quilometragens não negativas, cilindrada de 0 a 99,99 com até duas casas, válvulas/cilindros de 0 a 99, portas de 2 a 6 e ano manual mínimo de 1886. Uma suíte anterior havia falhado por testar cascata com um mapa; foi ajustada para objeto de record e passou, sem alteração da regra do produto.

O teste PostgreSQL isolado `VeiculoPostgresIntegrationTest#persisteCamposDeVeiculoNosLimitesPermitidos` passou **1/1** em 37,5 s, incluindo persistência de dados técnicos no limite, RENAVAM válido e quilometragem zero. A primeira execução usou um RENAVAM sintético inválido e falhou antes da persistência; a fixture foi corrigida com dígito verificador válido e o reteste passou. O teste atual usa Testcontainers e rollback transacional. O limite da cilindrada e de válvulas/cilindros foi aplicado também no DTO Spring, alinhando API e interface.

**Estado consolidado:** 25 controles — 19 APROVADOS, 4 BLOQUEADOS e 2 NÃO APLICÁVEIS; nenhum PENDENTE ou REPROVADO. VH-03B, VH-03C e VH-05C seguem bloqueados pela ausência de OS/serviços representativos no tenant QA e pelos efeitos permanentes de criar/encerrar OS. VH-06C segue bloqueado exclusivamente pela falta de leitor de tela no executor; os controles Axe, foco/teclado e reflow descritos em `matriz.csv` passaram. Parecer **PARCIAL / NÃO HOMOLOGADO** devido aos bloqueios aplicáveis. Próximo passo: regressão final direcionada da tela e, se permanecer verde, commit/publicação sem incluir os arquivos locais gerados de Next.js.


## Regressão direcionada final — veículos e histórico

O executor DEV foi reutilizado: PostgreSQL autenticado respondeu em `127.0.0.1:5434/nerisys`, Spring Boot e Angular passaram nos health checks e Flyway confirmou 30 migrations até V385. O Playwright executou o arquivo completo `tests/04-clientes/veiculos-historico/veiculos.spec.ts` com autenticação real: **8/8 aprovados, 0 falhas, 0 skips, 0 instáveis**. A suíte levou 77 s; startup e health do ambiente levaram 80 s; total 157 s. Passaram CRUD/foto/acessórios, busca por placa/chassi, paginação, histórico de quilometragem e OS autorizada, isolamento entre empresas, recuperação de rede, foco e teclado. Evidências atualizadas nos controles correspondentes da matriz.

**Checkpoint confirmado:** 25 controles — 19 APROVADOS, 4 BLOQUEADOS (VH-03B, VH-03C, VH-05C, VH-06C), 2 NÃO APLICÁVEIS e nenhum PENDENTE/REPROVADO. Parecer **PARCIAL / NÃO HOMOLOGADO** por ausência de fixture DEV segura para os cenários de OS/serviços e ausência de leitor de tela no executor. A regressão final da tela não substitui as evidências dos controles bloqueados. Próxima ação: revisar e commitar somente mudanças legítimas de veículo/homologação, preservando arquivos locais de geração Next.js e estado incremental do ambiente.

## Publicação incremental

As alterações validadas da rodada foram commitadas e publicadas em `neritech/master`: `02a269c1` (`fix(veiculos): enforce field limits and record homologation`). O commit inclui correções numéricas do DTO, testes direcionados, cobertura da tela e a matriz/checkpoint; arquivos de geração locais não foram incluídos. Publicação confirmada em `origin/neritech/master`.


## Revalidação dos bloqueios — 02/12/2026

A reabertura encontrou a branch `neritech/master` no commit publicado `b459fa32`; o apontador local de tracking estava desatualizado, mas `git ls-remote` confirmou que `origin/neritech/master` também aponta para `b459fa32`. O workspace preserva apenas alterações locais geradas por Next.js (`Backoffice/next-env.d.ts`, `PortalCliente/next-env.d.ts`, `landpage/next-env.d.ts` e `Backoffice/tsconfig.tsbuildinfo`), que não foram tocadas.

O health check confirmou PostgreSQL DEV autenticado (`nerisys`, PostgreSQL 16.16) e Flyway em V385, sem migrations pendentes; o backend Spring Boot estava parado e o health check encerrou com backend indisponível. Como não resta controle pendente executável no DEV e a regressão final da tela já passou 8/8, não reiniciei serviços nem repeti testes aprovados nesta retomada.

A revisão do código confirmou o bloqueio de dados: `OrdemServicoRepository#historicoPorVeiculo` só inclui OS encerradas ou autorizadas nos filtros relevantes; `OrdemServicoService#delete` rejeita OS terminais e autorizadas para preservar o histórico. Uma OS aberta não autorizada pode ser removida, mas não aparece na linha do tempo. Assim, criar fixture temporária pela API não permite testar a paginação da tela e a remoção por SQL violaria a retenção. Evidências/refências foram adicionadas a VH-03B, VH-03C e VH-05C.

A checagem do executor novamente não encontrou Orca, espeak-ng, espeak ou speech-dispatcher. VH-06C permanece bloqueado para teste com leitor de tela; instalar ou reconfigurar ferramenta não foi necessário para concluir os controles restantes, todos já com evidência. A matriz permanece em **25 controles: 19 APROVADOS, 4 BLOQUEADOS e 2 NÃO APLICÁVEIS**. Nenhum teste foi repetido e nenhum dado de DEV foi escrito nesta revalidação.
