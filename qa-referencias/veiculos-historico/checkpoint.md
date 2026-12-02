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
