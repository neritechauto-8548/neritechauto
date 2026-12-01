# Checkpoint — homologação de Gerenciar clientes

**Data:** 01/12/2026
**Branch:** `neritech/master`
**Commit-base desta etapa:** `81a2abd1`
**Estado:** **PARCIALMENTE HOMOLOGADO**

## Ambiente confirmado

- Checkout em `neritech/master`, atualizado com a origem e com o suporte Codex Cloud do commit `324f23a7f795831592e05a15dc8da6078f410eb7`.
- PostgreSQL 16.16 local em `127.0.0.1:5434/nerisys`, schema `public`; `SELECT 1` aprovado.
- Flyway validou 30 migrations até a versão 385, sem migrations pendentes.
- Backend Spring Boot DEV na porta 8080 e Angular na porta 4200 responderam aos health checks.
- Playwright usou login real e duas empresas QA fictícias. Nenhuma conexão Supabase, HML/PRD ou serviço externo foi usada.

## Evidências da rodada

- Playwright focado no cenário existente de paginação/colunas: 2/2 passaram (setup de login real + teste), cobrindo fechamento pelo X/máscara, clique dentro do diálogo, buscas, reordenação para cima/baixo, restauração sem salvar e preferência após reload.
- Playwright focado no cenário de etiquetas: 2/2 passaram (setup de login real + teste), cobrindo endereço principal, colunas, contatos canônicos da empresa, persistência, prévia/impressão e escape; falha 503 simulada bloqueou impressão até retry real aprovado.
- Playwright na regressão completa `tests/04-clientes`: 15/15 passaram (1 setup de login real + 14 cenários de produto), sem falhas, skips ou instabilidade. Inclui importação autenticada CSV, paginação/colunas e filtros, endereço de cliente e acionadores de impressão de etiquetas.
- Angular unitário: 21/21 testes em `routes/cliente/**/*.spec.ts`, aprovados após a alteração da tela. O Karma precisou de `CHROME_BIN=/usr/bin/chromium`, usando o Chromium já instalado.
- Java/PostgreSQL Testcontainers: 44/44 testes selecionados, sem falhas/erros/ignorados; PostgreSQL 16 efêmero separado do banco QA.
- A compilação Angular DEV do ciclo atual concluiu em 51 s pelo servidor de desenvolvimento, com avisos Sass preexistentes. O build Angular de produção (94 s) e Maven/Java 44/44 pertencem ao checkpoint anterior; não houve alteração backend nesta etapa.
- Inventário atualizado: 162 de 224 controles exercitados (72,3%); 0 parciais; 62 sem evidência suficiente. O teste de colunas cobre buscas, reordenação e restauração; o cenário de etiquetas valida endereço principal, contatos da empresa, colunas, persistência e erro/retry. Os limites de 5 MB/500 linhas do CSV estão implementados, mas não foram exercitados nos extremos.
- Cleanup de entidades sintéticas está em `finally` nos testes de escrita aprovados; após a regressão, a consulta no PostgreSQL confirmou zero clientes `Etiqueta QA` e zero endereços ligados a eles.
- Verificação após a regressão no PostgreSQL DEV: zero clientes com nome QA, zero contatos sintéticos, zero endereços, zero documentos `contrato-cliente-qa.pdf`, zero veículos `QA%` e zero OS `QA-%`.

## Alterações desta entrega

- Foi adicionado um cenário autenticado de edição de dados pessoais/complementares e estados legais, com leitura após PUT, CRUD visual de contato e endereço, validação de CEP, máscara, autopreenchimento, persistência e cleanup em `finally`.
- A screenshot do cenário foi preservada em `qa-referencias/clientes/evidencias/cliente-enderecos-e-contatos-crud.png`.
- A nova jornada de anexos rejeita MIME e assinatura PDF inválidos, persiste arquivo válido, confirma nome/bytes no download e exclui o documento. Screenshot preservada em `qa-referencias/clientes/evidencias/cliente-anexos-ui.png`.
- A jornada de endereço verifica o conteúdo da área de transferência e os parâmetros da URL do mapa sem abrir serviços externos; a saída foi atualizada na screenshot representativa.
- O botão anteriormente rotulado “Importar CSV” apenas baixava um modelo. Foi implementada importação real na tela com sessão autenticada, parser CSV com BOM/aspas/`;`, validação de cabeçalho/campos, até 5 MB e 500 linhas, gravação em lotes de cinco e resumo de erros por linha. O Playwright validou CSV inválido, parcial PF/PJ, rejeição de CPF inválido pela API, leitura dos registros e cleanup. Evidência em `evidencias/importacao-csv-clientes.png`. A primeira execução revelou uma falha no mapeamento de cabeçalho case-insensitive, corrigida antes da rodada aprovada.
- A jornada de etiquetas identificou e corrigiu o painel encoberto pelo `mat-sidenav`, adicionou nomes acessíveis aos toggles de empresa/emissão e impediu que salvar/fechar a personalização fechasse também o diálogo pai. O Playwright validou os filtros disponíveis, persistência do layout, configurações e três acionadores de impressão; o HTML gerado escapou o nome sintético com marcação. Screenshots em `evidencias/etiquetas-clientes-configuradas.png` e `evidencias/etiquetas-clientes-contatos-empresa.png` (contatos e razão social sintéticos). O teste intercepta `window.print`; um arquivo PDF efetivamente salvo não foi validado.
- Uma execução focada de edição de contato observou uma resposta incoerente isolada (nome concatenado e telefone antigo). Foram adicionadas asserções do valor dos campos e do corpo do PUT; duas execuções focadas subsequentes e a regressão completa final 15/15 passaram. A causa não foi reproduzida, então o caso permanece sob observação.
- As specs criam dados fictícios próprios e limpam cliente/veículo/categoria/OS em `finally`, sem depender de um cliente fixo preexistente.
- O cenário existente de paginação/colunas foi ampliado sem duplicar teste: busca nas listas disponíveis e selecionadas, fechamento pelo X e máscara, proteção contra clique dentro, reordenação subir/descer, restauração cancelada e persistência da ordem após reload. A falha inicial foi uma expectativa invertida no teste após mover a coluna para baixo; a ordem observada confirmou o comportamento da aplicação, e a asserção foi corrigida para comparar com a ordem original.
- O controle `CLI-UI-094` revelou que a prévia lia apenas `Empresa.telefone/email` legados, ignorando a lista ordenada `Empresa.contatos` da API atual. A tela agora exibe cada contato canônico com rótulo de tipo, preserva múltiplos valores e ordem, permite ocultar, persiste e escapa na impressão. Playwright autenticado validou o contrato GET real, prévia, impressão, alternância e reload usando fixture sintética na resposta; a empresa DEV permaneceu intacta. CLI-UI-094 exercitado; próximo CLI-UI-096 (usuário emissor).
- A configuração de `Colunas do endereço`, antes desabilitada e sem conteúdo na impressão, foi implementada sem API nova: ao abrir etiquetas, a tela consulta os endereços dos clientes visíveis pela API autenticada, limita a cinco requisições simultâneas, seleciona o principal e monta prévia/documento escapando campos. Erros impedem imprimir e oferecem retry. O teste verifica 503 simulado, recuperação por API real, endereço secundário ignorado, colunas/persistência e limpeza. Screenshot atualizada em `evidencias/etiquetas-clientes-configuradas.png`.
- A revisão visual identificou quebra de texto muito agressiva em layouts estreitos; o endereço passou a quebrar por palavra e o fluxo foi retestado.
- Ajustado seletor do status para o rótulo acessível visível, autocomplete de veículo para o nome com sufixo e confirmação de limpar filtros para respeitar que a ação remove busca e filtros avançados.
- Cobertura ampliada para oito larguras de viewport e para rejeição de consulta/cadastro sem sessão.
- Os componentes Angular da listagem e o CSS global foram alterados para entregar a importação CSV, corrigir o painel de etiquetas e nomear acessivelmente seus toggles; não houve mudança em backend, endpoint ou migration.

## Pendências antes de homologação integral

1. Prosseguir pelo próximo controle pendente, `CLI-UI-096` (usuário emissor nas etiquetas); então avançar pelos 62 controles ainda sem evidência e pelos limites/combinações dos 162 já exercitados.
2. Provisionar perfis de QA sem admin para permissões somente leitura, parciais e usuário inativo.
3. Validar por teclado e acessibilidade os drawers de endereço/contato/documentos já exercitados; testar falhas e permissões da área de transferência; executar WCAG 2.2 AA e zoom/reflow.
4. Para CSV, cobrir limites de 5 MB/500 linhas, aspas sem fechamento, falhas de rede, linhas extras e volume. Para etiquetas, validar arquivo PDF salvo, contatos do cliente, usuário emissor e outros perfis. Também testar ordenação crescente/decrescente da tabela e fluxos dependentes de CRM, atendimento, orçamento, vendas, financeiro e fiscal.
5. Exercitar falhas de rede/sessão, upload malicioso, concorrência, carga e performance com métricas.

**Critério de retomada:** iniciar pela revisão do arquivo `matriz-homologacao-2026-12-01.md` e atualizar o CSV somente com evidência reproduzível. Não promover para “HOMOLOGADO” enquanto os critérios pendentes forem aplicáveis.
