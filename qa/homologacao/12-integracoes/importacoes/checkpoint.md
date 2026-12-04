# Checkpoint — Importações

## Retomada — 04/12/2026

- Rota: `/importacoes/visual` (com redirecionamento de `/importacoes`); branch `neritech/master`.
- Base antes do incremento: `81d2653d` (`feat(importacoes): integrar importacao transacional de servicos`).
- Escopo: nove modelos CSV (Clientes, Fornecedores, Veículos, Serviços, Peças, NCM, Plano de contas, Financeiro e Ordens de serviço) e Histórico.
- Matriz independente: **7/11 APROVADOS, 4/11 REPROVADOS, 0/11 BLOQUEADOS**. Os controles aprovados sem impacto de código foram preservados.
- Aplicabilidade: 40 seções aplicáveis e 2 não aplicáveis (02 e 34), com justificativas em [aplicabilidade-42-secoes.csv](aplicabilidade-42-secoes.csv).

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

## Pendências reais

- **IM-06/07 — Reprovados:** confirmação, duplicidade e transação estão comprovadas para Serviços e Fornecedores, mas não há política de ignorar/resultados por linha; sete modelos continuam sem gravação integrada. A importação de OS existente limita 50 linhas e requer confirmação de atomicidade; financeiro e os demais modelos ainda precisam de contratos seguros antes de ativar.
- **IM-08 — Reprovado:** não há histórico tenant-scoped na API; a interface agora evita mostrar registros demonstrativos como reais.
- **IM-09 — Reprovado:** download de erros locais e mensagem de rejeição real funcionam, mas ID, fila, detalhe e cancelamento de execução persistida dependem de serviço de histórico ainda ausente.
- **IM-10 — Aprovado para as operações atuais:** sessão, permissões dos endpoints de Serviços e Fornecedores, negação a perfil LEITOR e isolamento entre empresas foram verificados. Sete importações desabilitadas não enviam arquivos; suas futuras APIs exigirão validação própria.

## Próxima retomada

Continuar em IM-06/07: avaliar primeiro a importação de OS já existente (até 50 linhas), provando/ajustando transação antes de expor; depois mapear finance, Clientes, Veículos, Peças, NCM e Plano de contas e integrar somente se não houver perda, o tenant/permissão forem aplicados e a atomicidade for comprovada. Manter os demais desabilitados até cumprir esses critérios. Depois retomar histórico/ciclo (IM-08/09). Não considerar o progresso atual como homologação integral.

## Preservação do workspace

As alterações alheias a Importações permaneceram fora do staging: `Backoffice/next-env.d.ts`, os PNGs em `FrontEnd/artifacts/compras-item-*`, `PortalCliente/next-env.d.ts`, `landpage/next-env.d.ts` e `Backoffice/tsconfig.tsbuildinfo`.
