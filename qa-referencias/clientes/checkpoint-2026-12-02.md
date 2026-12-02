# Checkpoint — homologação de Gerenciar clientes

**Data:** 02/12/2026
**Branch:** `neritech/master`
**Commit-base do ciclo documentado:** `0e6a0ab8`
**Último commit publicado antes do controle CLI-UI-006:** `d688794d`
**Estado:** **PARCIALMENTE HOMOLOGADO**

## Ambiente confirmado

- Checkout em `neritech/master`, atualizado com a origem e com o suporte Codex Cloud do commit `324f23a7f795831592e05a15dc8da6078f410eb7`.
- PostgreSQL 16.16 local em `127.0.0.1:5434/nerisys`, schema `public`; `SELECT 1` aprovado.
- Flyway validou 30 migrations até a versão 385, sem migrations pendentes.
- Backend Spring Boot DEV na porta 8080 e Angular na porta 4200 responderam aos health checks.
- Playwright usou login real e duas empresas QA fictícias. Nenhuma conexão Supabase, HML/PRD ou serviço externo foi usada.
- O `start.sh` Cloud direto parou antes de acessar o banco porque o shell não tinha bindings `DATABASE_*_DEV`. Para esta execução, o parser existente carregou `.dev/codex-cloud-runtime.env`, validou o PostgreSQL interno e apontou o datasource deste processo a `127.0.0.1:5434`; nenhum valor secreto foi exibido nem `.env`/configuração HML ou PRD foi alterada.

## Evidências da rodada

- CLI-UI-009 validado em 01/12/2026 BRT: cenário focado 2/2 (autenticação real + navegação), GET real `/api/v1/relatorios/clientes-dados` respondeu 200 com Bearer; estatísticas de total, status e PF/PJ foram comparadas com a resposta real acrescida de três fixtures somente em memória. A regressão atual passou 17/17.
- CLI-UI-013/014 validados em 01/12/2026 BRT pelo cenário CRUD de categoria já existente, sem duplicar teste: GET inicial, busca filtrada com Bearer e resultado persistido foram verificados; 503 controlado produziu alerta e a consulta seguinte retornou 200. Playwright focado 2/2, regressão atual 17/17. Consulta DEV posterior confirmou zero categorias e clientes de teste remanescentes. Inventário após esta etapa: 167/224 (74,6%), 57 pendentes.
- CLI-UI-018 validado em 01/12/2026 BRT no cenário CRUD de veículos: a navegação pela carteira preservou `clienteId` tanto sem veículo quanto com um veículo já persistido; os GETs paginados Bearer retornaram 200 e a linha do veículo foi conferida. Preferência de colunas restaurada e cleanup verificado; Playwright focado 2/2, regressão completa 17/17. PostgreSQL DEV confirmou zero categorias/clientes QA remanescentes. Inventário: 168/224 (75,0%), 56 pendentes. Commit `547f8886` publicado.

- Playwright focado no cenário existente de paginação/colunas: 2/2 passaram (setup de login real + teste), cobrindo fechamento pelo X/máscara, clique dentro do diálogo, buscas, reordenação para cima/baixo, restauração sem salvar e preferência após reload.
- Playwright focado no cenário de etiquetas: 2/2 passaram (setup de login real + teste), cobrindo endereço principal, colunas, contatos canônicos da empresa, persistência, prévia/impressão e escape; falha 503 simulada bloqueou impressão até retry real aprovado.
- Playwright na regressão completa `tests/04-clientes`: 17/17 passaram (1 setup de login real + 16 cenários de produto), sem falhas, skips ou instabilidade. Uma primeira execução anterior reutilizou processos DEV expirados e 13 cenários receberam `ERR_CONNECTION_REFUSED`; a execução seguinte iniciou serviços novos e passou integralmente. A rodada atual inclui navegação para relatório, busca de categoria com recuperação e navegação a veículos com zero ou um veículo vinculado.
- Angular unitário: 21/21 testes em `routes/cliente/**/*.spec.ts`, aprovados após a alteração da tela. O Karma precisou de `CHROME_BIN=/usr/bin/chromium`, usando o Chromium já instalado.
- Java/PostgreSQL Testcontainers: 44/44 testes selecionados, sem falhas/erros/ignorados; PostgreSQL 16 efêmero separado do banco QA.
- A compilação Angular DEV do ciclo atual concluiu em 51 s pelo servidor de desenvolvimento, com avisos Sass preexistentes. O build Angular de produção (94 s) e Maven/Java 44/44 pertencem ao checkpoint anterior; não houve alteração backend nesta etapa.
- Inventário atualizado após CLI-UI-009: 165 de 224 controles exercitados (73,7%); 0 parciais; 59 sem evidência suficiente. O teste de colunas cobre buscas, reordenação e restauração; o cenário de etiquetas valida endereço principal, contatos da empresa, colunas, persistência e erro/retry. Os limites de 5 MB/500 linhas do CSV estão implementados, mas não foram exercitados nos extremos.
- Cleanup de entidades sintéticas está em `finally` nos testes de escrita aprovados; após a regressão, a consulta no PostgreSQL confirmou zero clientes `Etiqueta QA` e zero endereços ligados a eles.
- Verificação após a regressão no PostgreSQL DEV: zero clientes `Etiqueta QA`, zero endereços associados, zero documentos `contrato-cliente-qa.pdf` e zero veículos `QA%` após a regressão DEV de 02/12.

## Alterações desta entrega

- CLI-UI-009 navegou de `/cliente/listar` para `/relatorios/relatorio-clientes` com autenticação real. O teste encontrou e corrigiu a contagem por substring, que incluía `INATIVO` na métrica de `ATIVO`; a normalização agora compara o status exato e o Playwright valida os três estados. Commit de código e teste `e33fd11a` publicado em `neritech/master`. CLI-UI-013/014 foram exercitados no teste de categoria estendido, commit `5e30b40e` publicado.

- Foi adicionado um cenário autenticado de edição de dados pessoais/complementares e estados legais, com leitura após PUT, CRUD visual de contato e endereço, validação de CEP, máscara, autopreenchimento, persistência e cleanup em `finally`.
- A screenshot do cenário foi preservada em `qa-referencias/clientes/evidencias/cliente-enderecos-e-contatos-crud.png`.
- A nova jornada de anexos rejeita MIME e assinatura PDF inválidos, persiste arquivo válido, confirma nome/bytes no download e exclui o documento. Screenshot preservada em `qa-referencias/clientes/evidencias/cliente-anexos-ui.png`.
- A jornada de endereço verifica o conteúdo da área de transferência e os parâmetros da URL do mapa sem abrir serviços externos; a saída foi atualizada na screenshot representativa.
- O botão anteriormente rotulado “Importar CSV” apenas baixava um modelo. Foi implementada importação real na tela com sessão autenticada, parser CSV com BOM/aspas/`;`, validação de cabeçalho/campos, até 5 MB e 500 linhas, gravação em lotes de cinco e resumo de erros por linha. O Playwright validou CSV inválido, parcial PF/PJ, rejeição de CPF inválido pela API, leitura dos registros e cleanup. Evidência em `evidencias/importacao-csv-clientes.png`. A primeira execução revelou uma falha no mapeamento de cabeçalho case-insensitive, corrigida antes da rodada aprovada.
- A jornada de etiquetas identificou e corrigiu o painel encoberto pelo `mat-sidenav`, adicionou nomes acessíveis aos toggles de empresa/emissão e impediu que salvar/fechar a personalização fechasse também o diálogo pai. O Playwright validou os filtros disponíveis, persistência do layout, configurações e três acionadores de impressão; o HTML gerado escapou o nome sintético com marcação. Screenshots em `evidencias/etiquetas-clientes-configuradas.png` e `evidencias/etiquetas-clientes-contatos-empresa.png` (contatos e razão social sintéticos). O teste intercepta `window.print`; um arquivo PDF efetivamente salvo não foi validado.
- Uma execução focada de edição de contato observou uma resposta incoerente isolada (nome concatenado e telefone antigo). Foram adicionadas asserções do valor dos campos e do corpo do PUT; duas execuções focadas subsequentes e a regressão completa final 16/16 passaram. A causa não foi reproduzida, então o caso permanece sob observação.
- As specs criam dados fictícios próprios e limpam cliente/veículo/categoria/OS em `finally`, sem depender de um cliente fixo preexistente.
- O cenário existente de paginação/colunas foi ampliado sem duplicar teste: busca nas listas disponíveis e selecionadas, fechamento pelo X e máscara, proteção contra clique dentro, reordenação subir/descer, restauração cancelada e persistência da ordem após reload. A falha inicial foi uma expectativa invertida no teste após mover a coluna para baixo; a ordem observada confirmou o comportamento da aplicação, e a asserção foi corrigida para comparar com a ordem original.
- O controle `CLI-UI-094` revelou que a prévia lia apenas `Empresa.telefone/email` legados, ignorando a lista ordenada `Empresa.contatos` da API atual. A tela agora exibe cada contato canônico com rótulo de tipo, preserva múltiplos valores e ordem, permite ocultar, persiste e escapa na impressão. Playwright autenticado validou o contrato GET real, prévia, impressão, alternância e reload usando fixture sintética na resposta; a empresa DEV permaneceu intacta. CLI-UI-094 exercitado na rodada anterior; o controle seguinte foi CLI-UI-096, agora exercitado conforme o registro abaixo.
- O controle `CLI-UI-006` foi validado com falha 503 simulada somente na primeira leitura da listagem; a mensagem recuperável e o botão `Tentar novamente` foram exibidos, e o retry autenticado consultou a API/PostgreSQL DEV real, retornou 200 e removeu o erro. Playwright focado 2/2 e regressão completa 16/16; nenhuma escrita ou evidência com dados pessoais foi criada.
- O controle `CLI-UI-096` revelou que o checkbox do usuário emissor era desabilitado de forma permanente. Agora ele usa o perfil já carregado por `AuthService.user()`, aguarda um nome válido, inclui `Emitido por` na prévia e no cabeçalho escapado da impressão e persiste a escolha. O teste buscou o perfil real autenticado, verificou ligar/desligar/reabrir e a impressão sem data; a identidade ficou apenas na asserção em memória e foi omitida das screenshots. CLI-UI-096 exercitado DEV 02/12/2026.
- A configuração de `Colunas do endereço`, antes desabilitada e sem conteúdo na impressão, foi implementada sem API nova: ao abrir etiquetas, a tela consulta os endereços dos clientes visíveis pela API autenticada, limita a cinco requisições simultâneas, seleciona o principal e monta prévia/documento escapando campos. Erros impedem imprimir e oferecem retry. O teste verifica 503 simulado, recuperação por API real, endereço secundário ignorado, colunas/persistência e limpeza. Screenshot atualizada em `evidencias/etiquetas-clientes-configuradas.png`.
- A revisão visual identificou quebra de texto muito agressiva em layouts estreitos; o endereço passou a quebrar por palavra e o fluxo foi retestado.
- Ajustado seletor do status para o rótulo acessível visível, autocomplete de veículo para o nome com sufixo e confirmação de limpar filtros para respeitar que a ação remove busca e filtros avançados.
- Cobertura ampliada para oito larguras de viewport e para rejeição de consulta/cadastro sem sessão.
- Os componentes Angular da listagem e o CSS global foram alterados para entregar a importação CSV, corrigir o painel de etiquetas e nomear acessivelmente seus toggles; não houve mudança em backend, endpoint ou migration.

## Pendências antes de homologação integral

1. `CLI-UI-018` foi validado; próximo controle sem evidência suficiente: `CLI-UI-025` (fechar o filtro avançado). Avançar pelos 56 controles pendentes e pelos limites/combinações dos 168 já exercitados.
2. Provisionar perfis de QA sem admin para permissões somente leitura, parciais e usuário inativo.
3. Validar por teclado e acessibilidade os drawers de endereço/contato/documentos já exercitados; testar falhas e permissões da área de transferência; executar WCAG 2.2 AA e zoom/reflow.
4. Para CSV, cobrir limites de 5 MB/500 linhas, aspas sem fechamento, falhas de rede, linhas extras e volume. Para etiquetas, validar arquivo PDF salvo, contatos do cliente e outros perfis. Também testar ordenação crescente/decrescente da tabela e fluxos dependentes de CRM, atendimento, orçamento, vendas, financeiro e fiscal.
5. Exercitar falhas de rede/sessão, upload malicioso, concorrência, carga e performance com métricas.

**Critério de retomada:** iniciar pela revisão do arquivo `matriz-homologacao-2026-12-02.md` e atualizar o CSV somente com evidência reproduzível. Não promover para “HOMOLOGADO” enquanto os critérios pendentes forem aplicáveis.
