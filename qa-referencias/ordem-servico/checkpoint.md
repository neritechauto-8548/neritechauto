# Ordem de Serviço — checkpoints da homologação

## Checkpoint atual — 2026-12-06

### Alvo e estado
- Alvo: Ordens de serviço, acompanhamento/calendário, indicadores e importações diretamente ligados à OS.
- Branch: `neritech/master`.
- HEAD base desta etapa: `8908bbf1` (primeira etapa OS-04 publicada em `neritech/master`).
- Ambiente: Codex Cloud DEV, Angular `127.0.0.1:4200`, Spring Boot DEV `127.0.0.1:8080`, PostgreSQL interno `127.0.0.1:5434/nerisys`, schema `public`.
- PostgreSQL 16.16 respondeu `SELECT 1`; Flyway validou 31 migrations até V386, sem migrations pendentes.
- Login Playwright real e APIs autenticadas do tenant QA 1; dados fictícios apenas.
- Não houve mudança de HML/PRD, migration, variável de segredo ou configuração externa.

### Aplicabilidade do catálogo de 42 seções
- 41 seções aplicáveis, incluindo a seção 16 em escopo parcial (jornada da OS, sem ampliar para jornada completa de compras/financeiro/atendimento).
- Seção 34 não aplicável nesta execução: nenhum provedor externo é necessário para os fluxos DEV selecionados; envios reais de e-mail/WhatsApp, pagamentos e emissão fiscal não foram acionados. Integrações internas continuam no escopo das seções 17 e 20.
- Justificativa individual das 42 seções: `evidencias/aplicabilidade-42-secoes.csv`.

### Matriz e progresso
- Mantidos os 12 controles originais, sem fragmentação para aumentar percentual.
- Status atual: 0 APROVADO, 9 PENDENTE, 0 REPROVADO, 3 BLOQUEADO, 0 NÃO APLICÁVEL.
- Progresso por controle aplicável: 0/12 aprovados (0%); 3/12 controles bloqueados por referências/regras de aceite ausentes e 9/12 pendentes por fluxos funcionais ainda executáveis.
- OS-01 teve busca, filtro, ordenação, paginação, colunas e ação de linha exercitados; OS-02 teve CRUD, status inicial, leitura persistida, PDF e remoção validados. Ambos estão BLOQUEADO somente para comparação visual com referências ausentes no checkout.
- OS-03 teve associação cliente/veículo pela UI, recuperação via API e rejeição backend de referências cruzadas validadas. BLOQUEADO apenas até esclarecer o critério de consentimento nas referências originais ausentes e validar a apresentação referenciada.
- OS-04: inclusão pelo catálogo/estoque, preços, quantidades, descontos percentual/fixo, totais server-side, leitura autenticada após gravação, recarga e exclusão unitária com confirmação foram validados em execução aprovada. Follow-up validou bloqueio/mensagens para percentuais acima de 100% e valor fixo acima do subtotal; limite igual ao subtotal continua permitido. Permanece PENDENTE para edição, remoção múltipla, compras/cotações e comparação visual. A cesta de cotações segue desabilitada por falta de mapeamento da integração.
- Os demais controles permanecem pendentes porque ainda possuem critérios funcionais sem teste; evidências parciais estão em EvidenciaAtual.
- Matriz: `matriz-requisitos.csv`. Cada controle tem objetivo, critério verificável, resultado esperado, evidência atual e status permitido. Evidências e status de 2026-11-13 foram preservados em `HistoricoAnterior`.

### Causa raiz, implementação e validação
- A empresa QA não possuía linhas em `status_os`; o formulário exigia `statusId`, mas não assinalava visualmente o campo. A gravação era barrada pela validação obrigatória sem um status selecionável.
- Criado `StatusOSProvisioner`, idempotente por empresa e protegido pela chave `(empresa_id, codigo)`, com os nove status padrão da OS.
- Provisionamento integrado ao cadastro de trial, instalação inicial e seed DEV QA. Não foi criada migration.
- O label de Status sinaliza `*` ao abrir uma nova OS.
- A spec existente deixou de exigir `PLAYWRIGHT_OS_EMPRESA_TESTE`: usa a sessão autenticada e tenant real QA, cria e remove cliente/OS sintéticos pela API no tenant atual e não conserva uma OS cancelada.

### Testes e tempos
1. `bash scripts/dev/test-backend.sh -Dtest=OrdemServicoTenantIntegrationTest#provisionaStatusPadraoDeOrdemDeFormaIdempotentePorEmpresa`: 1/1 passou, sem erro/falha/skip; Surefire 33,6 s. Verifica nove códigos e idempotência.
2. `bash scripts/dev/start.sh --codex-cloud --saas-only && bash scripts/dev/test.sh --codex-cloud --saas-only --skip-stripe-health tests/03-oficina/ordens-servico/ordens-servico.spec.ts --workers=1`: 4/4 passaram (setup de autenticação + três testes OS), 0 falhas, 0 ignorados, 0 flaky; Playwright 44,8 s. CRUD verificou status Aberta, edição, leitura pela API, PDF `%PDF-`, exclusão UI 204 e lista vazia. O fluxo JSON validou persistência, evento, indicadores visíveis e navegação ao detalhe.
3. `bash scripts/dev/test-backend.sh -Dtest=OrdemServicoTenantIntegrationTest`: 12/13 passaram em 51,4 s, zero erros/skip. Passaram os cenários de OS, isolamento JWT, autorização, etiqueta, importação atômica/duplicada, atividades, bloqueio após fechamento, conclusão repetida e provisionamento. Uma falha conhecida e fora do controle desta tela: `comprovantesERelatorioPdfDaVendaDiretaRespeitamTenantPermissaoEConteudoPersistido` espera `15.00`, enquanto o PDF de venda direta contém o valor localizado `R$ 15,00`. A falha foi registrada, sem alteração fora do escopo.
4. Empacotamento direcionado do backend: BUILD SUCCESS em 4,5 s. Angular recompilado no servidor DEV; inicializações/health dos lotes Playwright duraram 81 s, 79 s, 83 s, 89 s, 87 s e 82 s. A execução final de OS-01 passou em 2/2 (login + cenário) em 13,8 s.
5. Quatro execuções direcionadas do teste OS-01: primeiro erro no nome acessível do link; segundo tentou reabrir o menu checkbox que permanece aberto; terceiro usou valor serializado incorreto em select com ngValue. Cada causa foi corrigida; na quarta passaram filtro, ordenação, paginação, colunas e limpeza autenticada. As duas execuções que excederam 120 s criaram 16 OS sintéticas e o finally não conseguiu terminar o DELETE; IDs/prefixos foram conferidos e as fixtures removidas em transação PostgreSQL somente após confirmar zero dependências. A execução final removeu via API.
6. Consulta final ao PostgreSQL DEV: nove status em cada tenant QA; zero clientes sintéticos Cliente QA Ordem Serviço%, zero ordens OS-QA-% e zero OS LST%. SELECT 1 e Flyway V386 foram confirmados.
7. OS-03: o cenário `associa o veículo do cliente selecionado à ordem de serviço e recupera o vínculo` passou em 2/2 com autenticação real (setup + UI), 17,1 s no Playwright e 9,4 s no cenário. Criou cliente/veículo fictícios, conferiu a lista por cliente, selecionou ambos no formulário, abriu a OS e recuperou `clienteId`/`veiculoId` iguais pela API. Teste backend `jwtDaEmpresaAIsolaLeituraEdicaoExclusaoEReferencias` passou 1/1 em 45,6 s: rejeitou veículo de outra empresa e veículo do mesmo tenant associado a outro cliente, sem persistir a OS inválida. Consulta PostgreSQL após o teste: zero cliente, veículo ou OS da fixture. Duas falhas de fixture foram corrigidas antes do passe: placa sintética fora do formato brasileiro e leitura da resposta de lista encapsulada em `data`.
8. OS-04: teste Playwright `adiciona serviço e peça com descontos e persiste os totais da OS` passou em 2/2 (login real + cenário), 28,8 s total; cenário 20,9 s. Validou seleção por catálogo e estoque; quantidade 2, preços 100/50; serviço com 10% de desconto (200 → 180); produto com desconto fixo de 25 (100 → 75); total OS 255 pela tela e GET autenticado. Reload preservou itens e totais. Exclusão de serviço pela UI com confirmação retornou 204 e recalculou total para 75. PostgreSQL DEV confirmou zero clientes/OS/itens sintéticos; Flyway 31/V386. Evidência detalhada está em `evidencias/execucoes-ui-2026-12-06.md`.
9. OS-04 follow-up: Playwright 2/2, 26,7 s total, cenário 19,3 s. OS sintética criada pela API autenticada para isolar a tela de itens (abertura de cabeçalho continua coberta por OS-02). UI validou percentual 101% e desconto fixo R$101 acima do subtotal: mensagens acessíveis e botão desabilitado; limite fixo igual ao subtotal habilitado. GET autenticado confirmou que a tentativa inválida não persistiu item nem alterou o total 255. Após limpeza, PostgreSQL confirmou zero clientes/OS/itens sintéticos; Flyway 31/V386. O follow-up não conseguiu acionar de forma estável o menu de edição nessa navegação direta; edição e remoção múltipla seguem pendentes. A cesta de cotação está desabilitada e sem mapeamento; referências visuais continuam ausentes.

### Evidências e limitações
- Evidência de execuções e causas: evidencias/execucoes-ui-2026-12-06.md. Relatórios ignorados pelo Git: FrontEnd/test-results/results.json, results.xml, screenshots em FrontEnd/test-results/03-oficina-ordens-servico-* e PDF sintético.
- Inventário histórico registra 83 referências, mas os arquivos de imagem/PDF não estão neste checkout; só `inventario.csv`, matriz e checkpoints estão disponíveis. Comparação visual 1:1 das telas e 17 PDFs não pôde ser feita.
- Capturas atuais comprovam abertura, responsividade e listagem funcional filtrada/ordenada; não comprovam cálculos dos indicadores ou todos os documentos. A captura específica de OS-03 está no diretório de resultados Playwright, ignorado pelo Git.
- A evidência anterior de CRUD de 2026-11-13 foi preservada como histórica. Ela usava PostgreSQL 15/tenant 12 e não substitui a validação DEV atual.

### Próxima etapa retomável
- OS-01: comportamento funcional exercitado; comparação visual bloqueada até as imagens de referência estarem acessíveis.
- OS-02: CRUD exercitado; comparação visual bloqueada pelas imagens 01.1/01.2 ausentes.
- OS-03: associação e isolamento funcionais validados; BLOQUEADO pela falta das referências 01.3/01.6/01.7 e definição verificável de consentimento LGPD para esse fluxo. Não criar consentimento presumido.
- Próxima etapa: analisar edição/ações de OS-04 e viabilidade de remoção múltipla; tratar compras/cotações somente quando houver regra e mapeamento verificáveis. Respeitar o limite de tentativas por causa e então avançar para OS-05/06 e demais controles, reutilizando evidências aprovadas enquanto código/dados/configuração permanecerem iguais.
- Depois cobrir checklists/observações/financeiro/documentos, filtros e cálculos de calendário/indicadores, origens de importação e orçamentos migrados. Manter as limitações externas registradas e retestar apenas critérios afetados.

### Commit do lote
- Histórico publicado antes desta atualização: `b49411d` (provisionamento de status), `2c103784` (vínculo cliente/veículo) e `8908bbf1` (base de descontos/totais OS-04); o merge sincronizado de OS-03 era `06431809`. Alterações locais de Relatórios, Compras e demais módulos permanecem fora do lote OS-04.

---

## Histórico anterior — checkpoint de 2026-11-13 (preservado)


## Referências
- Diretório: `C:\Users\alexa\OneDrive\Documentos\sistemas telas\Ultracar NeriTech\ultra new\07 - Orçamentos e Serviços\04 - ordem serviço`.
- Inventário: 83 arquivos (66 imagens e 17 PDFs), todos com SHA-256; 21 páginas PDF renderizadas e revisadas em pranchas locais temporárias.
- Cada referência está mapeada em `matriz-requisitos.csv` (12 requisitos) e tem análise individual em `inventario.csv`.

## Ambiente confirmado
- Backend local: Spring profile `prod`; JDBC do `backend/.env`: `jdbc:postgresql://localhost:5434/nerisys`; PostgreSQL 15.4; schema `public`.
- Processo JDBC ativo em `127.0.0.1`; configuração do processo coincide com `.env` carregado por Spring Dotenv.
- Flyway: V366, V367 e V368 aplicadas com sucesso em `nerisys.public`; V366 criou `informativos` e `informativos_destinatarios` (não é migration necessária para OS nesta retomada).
- Login Playwright realizado no formulário real: userId 14, empresa/tenant 12; sessão guardada fora do Git em `%LOCALAPPDATA%\NeritechAuto\playwright\ordem-servico.json`.
- Não houve gravações fora de `nerisys` e da base local isolada para integração. A base de integração usa somente DDL extraído do schema, sem dados.

## Trabalho realizado e evidências
- Criada OS sintética via frontend autenticado: POST 201; id 22, `numero_os` `OS-30847`; linha verificada em `ordens_servico` com `empresa_id=12`, cliente sintético e marcador interno `TESTE_MVP_`.
- Leitura autenticada GET 200, recarga preservou os dados; busca por número localizou a linha.
- Edição pelo detalhe: PUT 200; marcador `_EDITADO` conferido no DTO e PostgreSQL.
- Exclusão pela ação de menu adicionada (exigência faltante do frontend), com confirmação; DELETE 204; banco confirmou ausência do registro e dependências antes da exclusão tinham contagem zero.
- `OrdemServicoTenantIntegrationTest`: 1 teste/0 falhas/0 erros aprovado em PostgreSQL 15.4 com schema atual local (base isolada sem registros copiados), incluindo isolamento tenant e CRUD.
- `yarn build`: aprovado; avisos de orçamento SCSS preexistentes nas telas de cliente/perfil.
- Comparação visual detectou divergência relevante entre o menu/listagem e as referências (abas de OS e muitas colunas/ações não aparecem). Captura técnica temporária: `%TEMP%\neritech-os-list.png`; detalhe: `%TEMP%\neritech-os-detail.png`.

## Limitações e gates pendentes
- Os fluxos de itens/compras/cotações, inspeção/checklists, atividades, comunicações, comissões/financeiro, calendário, indicadores e importações continuam sem testes Playwright reais nesta sessão.
- Não foram feitas comparações 1:1 de todas as 66 imagens nem gerados os documentos reais do sistema para comparação com os 17 PDFs.
- A validação total de schema via Hibernate revelou mapeamento preexistente fora do escopo: entidade `aliquotas_impostos` espera `aliquota`, ausente na tabela PostgreSQL. A integração foi executada com `ddl-auto=none` sobre schema real; Flyway V319 de uma base vazia também falhou por logins de duas letras que violam constraint de 3 caracteres. Nenhuma migration aplicada ao banco principal foi editada.
- V366/V367/V368 já estavam aplicadas; nenhuma migration nova de OS foi necessária para os fluxos cobertos.

## Próximo passo concreto
1. Resolver divergências visuais/funcionais da listagem de OS e comparar cada referência 1:1.
2. Validar os 10 requisitos restantes por Playwright e PostgreSQL, incluindo saídas PDF reais.
3. Corrigir falhas e executar regressão relevante; então atualizar estados e evidências desta matriz/checkpoint.

## Status
`PARCIAL — NÃO VALIDADO` (gates visual, cobertura total, documentos e fluxos não executados pendentes).
