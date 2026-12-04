# Checkpoint — Importações

## Estado atual — 04/12/2026, Marco 5

- Branch `neritech/master`; base versionada antes deste checkpoint `294cc2e9` (`feat(importacoes): integrar plano de contas`).
- **Progresso: 9/11 controles APROVADOS, 2/11 REPROVADOS, 0 BLOQUEADOS.** IM-08 e IM-09 avançaram após a integração do histórico; IM-06 e IM-07 continuam reprovados. A tela não está integralmente homologada.
- Aplicabilidade preservada: 40/42 seções; 02 e 34 não aplicáveis, justificadas em `aplicabilidade-42-secoes.csv`.
- Migration V386 foi aplicada e validada no PostgreSQL DEV 16.16. Serviços, Fornecedores e Plano de Contas agora registram IDs e estados reais; a API restringe a consulta por empresa e usuário, os filtros têm limites verificáveis e nenhum conteúdo do CSV é armazenado no histórico.
- A tela mostra filtros, lista, detalhe e resumo CSV seguro de rejeição. Importações são síncronas e transacionais: fila e cancelamento não se aplicam. O histórico atualizado passou pelas verificações responsivas e Axe A/AA.
- Verificações deste marco: build Angular development **sucesso em 56,0 s**; Playwright da tela: 11/12 no primeiro ciclo, com a única falha em uma expectativa antiga “Histórico indisponível”; asserção atualizada e caso retestado **1/1 em 4,5 s** (12 cenários distintos aprovados, sem repetir os 11 que passaram); backend dirigido **11/11** no lote anterior e reteste de `PlanoContaImportacaoIntegrationTest` **1/1**, incluindo isolamento entre dois usuários da mesma empresa (39,58 s de teste; 44,73 s Maven). DEV validado em PostgreSQL 16.16/Flyway V386; backend iniciou em 27 s e Angular em 55–57 s.
- Pendências de produto: IM-06 exige política de duplicidade e resultados por linha; IM-07 exige integração segura e transacional para os seis modelos restantes (Clientes, Veículos, Peças, NCM, Financeiro e Ordens de serviço). Os contratos inseguros ou sem mapeamento descritos adiante continuam sem alteração; não habilitar gravação baseada nesses contratos.
- **Próxima retomada:** continuar IM-06/07 somente em integrações cujo contrato completo, tenant/permissão, retenção de campos e atomicidade possam ser comprovados. Não repetir IM-08/09/11 sem mudança que os afete. Se produto não fornecer modelo seguro para os seis tipos, registrar o bloqueio funcional e concluir controles independentes; não declarar homologação integral.


## Retomada — 04/12/2026

- Rota: `/importacoes/visual` (com redirecionamento de `/importacoes`); branch `neritech/master`.
- Base antes do incremento: `81d2653d` (`feat(importacoes): integrar importacao transacional de servicos`).
- Escopo: nove modelos CSV (Clientes, Fornecedores, Veículos, Serviços, Peças, NCM, Plano de contas, Financeiro e Ordens de serviço) e Histórico.
- Matriz independente: **7/11 APROVADOS, 4/11 REPROVADOS, 0/11 BLOQUEADOS**. Os controles aprovados sem impacto de código foram preservados.
- Aplicabilidade: 40 seções aplicáveis e 2 não aplicáveis (02 e 34), com justificativas em [aplicabilidade-42-secoes.csv](aplicabilidade-42-secoes.csv).

## Marco 4 — Importação transacional de Plano de Contas

- O modelo CSV de três campos agora importa contas pais (`0000.`) e filhas (`0000.0000`) pelo endpoint autenticado `/v1/financeiro/plano-contas/importar`. A empresa e o usuário auditor vêm da sessão; a permissão é a mesma do cadastro individual.
- O backend valida máscara, descrição, natureza R/D, duplicidade no lote e na empresa, existência/atividade do pai e consistência de natureza. Ordena pais antes de filhas mesmo quando o arquivo apresenta a filha primeiro, grava tudo em uma única transação e registra o usuário autenticado em `criado_por`.
- Campos do CSV foram mapeados para o domínio sem perda; nível, vínculo pai/filha, tipo contábil, natureza do saldo, tipo geral e classificação obrigatória de despesa recebem valores derivados de R/D e hierarquia. A UI só habilita a gravação para arquivo localmente válido, confirma antes do POST e informa o resultado real.
- Segurança e integridade foram comprovadas no PostgreSQL Testcontainers 16.16: importação pai/filha fora de ordem, usuário de auditoria, outro tenant não vê registros, LEITOR recebe 403 e duplicidade rejeita o lote sem persistência parcial.
- Serviços, Fornecedores e Plano de Contas são os três modelos com escrita real. Clientes, Veículos, Peças, NCM, Financeiro e Ordens de Serviço continuam sem gravação; não considerar a tela integralmente homologada.

## Marco 2 — Importação real do catálogo de Serviços

- O modelo Serviços envia até 1.000 linhas ao endpoint transacional existente `/v1/recursos/servicos/importar`; o servidor usa tenant e autorização da sessão. Código, descrição, unidade, área, subárea, tempo e observação são mapeados. Preços e Código Temporário (Referência) não são enviados; referência preenchida é rejeitada para não descartar dados.
- A confirmação global exige decisão explícita. Cancelar não envia POST; confirmar só fica habilitado para o lote validado. A resposta real apresenta a quantidade gravada. Rejeição mantém a revisão, mostra o motivo do servidor e informa que o lote inteiro foi rejeitado.
- A política de duplicidade é transacional: repetição dentro do arquivo é recusada localmente; repetição na mesma requisição retorna 422; código já cadastrado retorna 400 pela regra de domínio. Testes confirmaram rollback sem serviço ou área parcial.
- A observação persiste em `servicos.instrucoes_execucao`; serviço criado aparece na busca do catálogo. Perfil LEITOR é negado e outra empresa não enxerga o registro.
- A confirmação global foi elevada a z-index 30000 para ficar acima do overlay fullscreen de Importações (25000); o teste de cancelamento reproduziu e comprovou a correção.
- Os outros sete tipos seguem em validação local e com gravação desabilitada. Serviços e Fornecedores são integrações reais, mas a tela como um todo ainda não está homologada integralmente.

## Marco 3 — Importação real de Fornecedores

- O modelo Fornecedores foi alinhado ao contrato do domínio e passou a oferecer Tipo de Pessoa, Nome, Nome Fantasia, Email, CPF/CNPJ, Inscrição Estadual, celular, telefone, CEP, endereço, classificação e observações. Campos persistidos sem perda no endpoint `/v1/fornecedores/referencia/importar`; limite de 500 linhas compatível com o servidor.
- A validação local verifica valores enumerados de tipo/UF/classificação, CPF/CNPJ válido e compatível com Tipo de Pessoa, documento repetido no lote, email e CEP. O backend repete as validações de confiança, valida limites, usa tenant/permissão da sessão e mantém transação. Dados bancários não fazem parte deste modelo.
- Playwright confirmou lote real no cadastro DEV e sua presença na listagem após busca, incluindo email e telefone. PostgreSQL Testcontainers confirmou todos os campos adicionais, classificação, tenant, negação a LEITOR/outro tenant e rollback quando um registro do lote conflita com documento já cadastrado.
- O modal agora distingue Serviços e Fornecedores na confirmação e no resultado. Nenhum outro tipo foi habilitado.

## Marco concluído: seleção e validação local de CSV

- A área de arquivo aceita seleção e arrastar/soltar, recusa extensão diferente de `.csv`, arquivo vazio e arquivos acima de 200 MB; o limite exato é permitido.
- O leitor processa CSV UTF-8 com BOM, `;`, aspas escapadas, CRLF e campos multiline sem carregar o arquivo inteiro em memória. Cabeçalhos, contagem de colunas, obrigatoriedade, formatos declarados e limite de linhas são verificados.
- Erros reais identificam arquivo, linha e coluna. A interface mostra até 200 ocorrências; o download exporta até 5.000 detalhes. Valores iniciados como fórmulas de planilha são neutralizados no CSV de erros.
- Os nove modelos passaram por um exemplo válido e exibiram contadores calculados. Serviços e Fornecedores possuem gravação real; os outros sete tipos continuam sem escrita e explicam a indisponibilidade.
- Estados fictícios de fila/sucesso/detalhe e histórico fixo foram removidos do fluxo acessível. O Histórico informa que a API ainda não está integrada.
- O banco DEV permaneceu somente leitura nesta etapa. Não houve chamadas de escrita, persistência, migration ou mudança em HML/PRD.

## Evidências deste marco

- `importacoes-csv.spec.ts`: 7/7 testes unitários passaram no Chromium do sistema.
- `importacoes-centro.spec.ts`: sete cenários distintos passaram em execuções direcionadas de 04/12; seis passaram juntos em 30,8 s e os dois cenários de Fornecedores foram retestados após a última validação do servidor (2/2 em 11,9 s). Responsividade/Axe com o modelo atualizado passou 1/1 em 6,9 s, sem overflow em 320/768/1440 px nem violações A/AA. Um primeiro teste de persistência usou seletor obsoleto e expirou; o seletor foi ajustado à interface atual e passou. Rodadas separadas perderam o servidor Angular entre comandos; startup DEV e Playwright foram então executados juntos.
- `ng build --configuration development`, com `NG_BUILD_MAX_WORKERS=1`: sucesso em 54,2 s após as alterações. Avisos Sass `@import` permanecem nos relatórios; baseline-browser-mapping também avisou que seus dados estão desatualizados.
- Testes backend: `RecursosReferenciaControllerTest` já havia passado 12/12; reteste direcionado de `RecursosReferenciaIntegracaoTest#importaServicoComSubareaEAplicaPrecoSomenteNaEmpresaAutenticada` passou 1/1 em 57,6 s com PostgreSQL Testcontainers 16.16, incluindo observação, tenant, permissão e rollback.
- `bash scripts/dev/health.sh --codex-cloud --saas-only`: PostgreSQL DEV 16.16 autenticado, `SELECT 1`, 30 migrations Flyway até V385, backend e Angular saudáveis.
- Comandos, ambiente e limitações de autenticação estão em [execucao-dev.md](evidencias/execucao-dev.md).

### Reteste do Marco 4

- `PlanoContaImportacaoIntegrationTest`: 1/1 aprovado no PostgreSQL Testcontainers (teste final 36,7 s); verificou duplicidade no arquivo e no domínio, filha sem pai e natureza incompatível além de tenant/permissões/rollback. Build do backend: sucesso em 22,1 s; build Angular development: sucesso em 94,7 s.
- Playwright DEV focado: 6/6 aprovado em 32,8 s, cobrindo validação local e importação de Plano de Contas, habilitação somente dos três modelos integrados e regressão de confirmação/persistência em Serviços e Fornecedores.
- As evidências verificam o envelope real da API (`data`); duas primeiras execuções expuseram expectativas incorretas do teste sobre o envelope. A execução corrigida passou.
- Health DEV confirmou PostgreSQL 16.16, Flyway V385, backend e Angular saudáveis. Clientes, Veículos, Peças, NCM, Financeiro e OS permanecem sem escrita; IM-06/07 e IM-08/09 continuam reprovados.

## Pendências reais

- **IM-06/07 — Reprovados:** confirmação, duplicidade e transação estão comprovadas para Serviços, Fornecedores e Plano de Contas, mas não há resultado por linha; seis modelos continuam sem gravação integrada. O endpoint de OS cria ordens de atendimento e não corresponde ao modelo CSV histórico por item; financeiro e os outros modelos ainda precisam de contratos seguros antes de ativar.
- **Clientes, Veículos e Peças:** a revisão não encontrou endpoint de importação. Os modelos exigem mapeamento para agregados e chaves relacionadas; ainda não há adaptador em lote com tenant, permissão e rollback comprovados.
- **Financeiro:** `/v1/financeiro/lancamentos-migrados/importar` não tem `@PreAuthorize`, aceita `empresaId` arbitrário e o DTO cobre menos campos que o CSV de histórico. A opção de ligar a tela a esse endpoint foi recusada por risco de escrita fora do tenant e perda de dados.
- **NCM:** a API de cadastro não exige permissão e o request armazena somente código, descrição e alíquota de IPI, enquanto o CSV tem outros campos fiscais. Não habilitar sem segurança tenant/permissionada e um contrato sem perda.
- **Ordens de Serviço:** o endpoint existente importa abertura de atendimento atual, enquanto o CSV representa histórico por item e contém dados/estados que não existem no DTO. É necessário um contrato próprio de histórico.
- **IM-08 — Reprovado:** não há histórico tenant-scoped na API; a interface agora evita mostrar registros demonstrativos como reais.
- **IM-09 — Reprovado:** download de erros locais e mensagem de rejeição real funcionam, mas ID, fila, detalhe e cancelamento de execução persistida dependem de serviço de histórico ainda ausente.
- **IM-10 — Aprovado para as operações atuais:** sessão, permissões dos endpoints de Serviços, Fornecedores e Plano de Contas, negação a perfil LEITOR e isolamento entre empresas foram verificados. Seis importações desabilitadas não enviam arquivos; suas futuras APIs exigirão validação própria.

## Próxima retomada antes do Marco 5 (histórica)

Continuar em IM-06/07: mapear Clientes, Veículos, Peças, NCM e Financeiro; não ligar o endpoint de OS ao CSV histórico, pois seus contratos têm semânticas distintas. Integrar somente quando todos os campos tiverem destino, tenant/permissão forem aplicados e a atomicidade for comprovada. Manter os seis desabilitados até cumprir esses critérios. Depois retomar histórico/ciclo (IM-08/09). Não considerar o progresso atual como homologação integral.

## Preservação do workspace

As alterações alheias a Importações permaneceram fora do staging: `Backoffice/next-env.d.ts`, os PNGs em `FrontEnd/artifacts/compras-item-*`, `PortalCliente/next-env.d.ts`, `landpage/next-env.d.ts` e `Backoffice/tsconfig.tsbuildinfo`.
