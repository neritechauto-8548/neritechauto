# Checkpoint — Importações

## Retomada — 04/12/2026

- Rota: `/importacoes/visual` (com redirecionamento de `/importacoes`); branch `neritech/master`.
- Base desta retomada: `28dbb596` (`feat(importacoes): validate local CSV files`).
- Escopo: nove modelos CSV (Clientes, Fornecedores, Veículos, Serviços, Peças, NCM, Plano de contas, Financeiro e Ordens de serviço) e Histórico.
- Matriz independente: **7/11 APROVADOS, 4/11 REPROVADOS, 0/11 BLOQUEADOS**. Os controles aprovados sem impacto de código foram preservados.
- Aplicabilidade: 40 seções aplicáveis e 2 não aplicáveis (02 e 34), com justificativas em [aplicabilidade-42-secoes.csv](aplicabilidade-42-secoes.csv).

## Marco 2 — Importação real do catálogo de Serviços

- O modelo Serviços envia até 1.000 linhas ao endpoint transacional existente `/v1/recursos/servicos/importar`; o servidor usa tenant e autorização da sessão. Código, descrição, unidade, área, subárea, tempo e observação são mapeados. Preços e Código Temporário (Referência) não são enviados; referência preenchida é rejeitada para não descartar dados.
- A confirmação global exige decisão explícita. Cancelar não envia POST; confirmar só fica habilitado para o lote validado. A resposta real apresenta a quantidade gravada. Rejeição mantém a revisão, mostra o motivo do servidor e informa que o lote inteiro foi rejeitado.
- A política de duplicidade é transacional: repetição dentro do arquivo é recusada localmente; repetição na mesma requisição retorna 422; código já cadastrado retorna 400 pela regra de domínio. Testes confirmaram rollback sem serviço ou área parcial.
- A observação persiste em `servicos.instrucoes_execucao`; serviço criado aparece na busca do catálogo. Perfil LEITOR é negado e outra empresa não enxerga o registro.
- A confirmação global foi elevada a z-index 30000 para ficar acima do overlay fullscreen de Importações (25000); o teste de cancelamento reproduziu e comprovou a correção.
- Os outros oito tipos seguem em validação local e com gravação desabilitada. Serviços é uma integração real, mas a tela como um todo ainda não está homologada integralmente.

## Marco concluído: seleção e validação local de CSV

- A área de arquivo aceita seleção e arrastar/soltar, recusa extensão diferente de `.csv`, arquivo vazio e arquivos acima de 200 MB; o limite exato é permitido.
- O leitor processa CSV UTF-8 com BOM, `;`, aspas escapadas, CRLF e campos multiline sem carregar o arquivo inteiro em memória. Cabeçalhos, contagem de colunas, obrigatoriedade, formatos declarados e limite de linhas são verificados.
- Erros reais identificam arquivo, linha e coluna. A interface mostra até 200 ocorrências; o download exporta até 5.000 detalhes. Valores iniciados como fórmulas de planilha são neutralizados no CSV de erros.
- Os nove modelos passaram por um exemplo válido e exibiram contadores calculados. Serviços agora possui gravação real; os outros oito tipos continuam sem escrita e explicam a indisponibilidade.
- Estados fictícios de fila/sucesso/detalhe e histórico fixo foram removidos do fluxo acessível. O Histórico informa que a API ainda não está integrada.
- O banco DEV permaneceu somente leitura nesta etapa. Não houve chamadas de escrita, persistência, migration ou mudança em HML/PRD.

## Evidências deste marco

- `importacoes-csv.spec.ts`: 7/7 testes unitários passaram no Chromium do sistema.
- `importacoes-centro.spec.ts`: os oito testes passaram em execuções direcionadas; seis novos/alterados cenários somaram 6/6 nas rodadas individuais ou agrupadas. Cobertura adicional: regras de Serviços, confirmação/cancelamento, persistência real, duplicidade no domínio e limite transacional. Os dois testes de rota e Axe/modelos já aprovados foram reutilizados porque não houve mudança que afetasse esses controles.
- `ng build --configuration development`, com `NG_BUILD_MAX_WORKERS=1`: sucesso em 54,2 s após as alterações. Avisos Sass `@import` permanecem nos relatórios; baseline-browser-mapping também avisou que seus dados estão desatualizados.
- Testes backend: `RecursosReferenciaControllerTest` já havia passado 12/12; reteste direcionado de `RecursosReferenciaIntegracaoTest#importaServicoComSubareaEAplicaPrecoSomenteNaEmpresaAutenticada` passou 1/1 em 57,6 s com PostgreSQL Testcontainers 16.16, incluindo observação, tenant, permissão e rollback.
- `bash scripts/dev/health.sh --codex-cloud --saas-only`: PostgreSQL DEV 16.16 autenticado, `SELECT 1`, 30 migrations Flyway até V385, backend e Angular saudáveis.
- Comandos, ambiente e limitações de autenticação estão em [execucao-dev.md](evidencias/execucao-dev.md).

## Pendências reais

- **IM-06/07 — Reprovados:** confirmação, duplicidade e transação estão comprovadas para Serviços, mas a matriz de duplicidade por linha/ignorar ainda não existe e os outros oito tipos não têm gravação integrada nesta tela. A API de fornecedores mapeada não cobre todas as colunas atuais; os contratos de financeiro e OS também precisam de validação de tenant e mapeamento antes de ativar.
- **IM-08 — Reprovado:** não há histórico tenant-scoped na API; a interface agora evita mostrar registros demonstrativos como reais.
- **IM-09 — Reprovado:** download de erros locais e mensagem de rejeição real funcionam, mas ID, fila, detalhe e cancelamento de execução persistida dependem de serviço de histórico ainda ausente.
- **IM-10 — Aprovado para as operações atuais:** sessão, permissão do endpoint de Serviços e isolamento entre empresas foram verificados. Oito importações desabilitadas não enviam arquivos; suas futuras APIs exigirão validação própria.

## Próxima retomada

Continuar em IM-06/07: mapear os contratos de cada tipo e integrar somente quando o destino persistir os campos sem perda, aplicar autorização e tenant, e oferecer atomicidade documentada. Manter os outros tipos desabilitados até cumprir isso. Depois retomar histórico/ciclo de execução (IM-08/09). Reutilizar os testes e evidências aprovados sem alteração de código relacionada; não considerar a integração de Serviços como homologação integral.

## Preservação do workspace

As alterações alheias a Importações permaneceram fora do staging: `Backoffice/next-env.d.ts`, os PNGs em `FrontEnd/artifacts/compras-item-*`, `PortalCliente/next-env.d.ts`, `landpage/next-env.d.ts` e `Backoffice/tsconfig.tsbuildinfo`.
