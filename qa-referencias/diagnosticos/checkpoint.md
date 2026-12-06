# Checkpoint — Diagnósticos (DEV)

Atualizado em 2026-12-06 UTC. Branch `neritech/master`. Base observada: `6de23a7c` (`docs(checklist): record published checkpoint`).

## Alvo e parecer

Tela SaaS de Diagnósticos: lista/criação em `/diagnostico` e detalhe em `/diagnostico/:id`. Não havia checkpoint nem matriz próprios para esta tela; este diretório passa a ser a referência única. O checkout já continha alterações de outros módulos. Elas foram preservadas e não pertencem ao commit desta entrega.

Resultado do escopo: **11/11 controles aplicáveis APROVADOS no DEV**. O catálogo das 42 seções tem 38 aplicáveis e quatro justificadamente não aplicáveis em `evidencias/aplicabilidade-42-secoes.csv`. Isto homologa tecnicamente a tela no DEV; não declara o SaaS inteiro regressivamente aprovado nem substitui HML/PRD.

## Implementações e correções

- Listagem e drawer corrigidos para não criar `<main>` aninhado no shell; contraste de texto ajustado para o tema escuro e cartões claros; drawer recebeu nome acessível ligado ao título.
- Request do diagnóstico agora limita `relatoCliente` a 2.000 caracteres e rejeita IDs não positivos.
- Serviço valida `pecasNecessarias` no servidor: JSON e situação reconhecidos, IDs sem duplicação, produto da empresa ativa, tipo `PECA`, habilitado para diagnóstico; a descrição persistida é sempre a descrição do catálogo. Pedidos inválidos não criam diagnóstico.
- Campo `dataEntrada` permanece opcional no contrato API para manter o fluxo existente de solicitações de OS, que deriva o veículo/cliente da OS e usa a data padrão. O formulário desta tela mantém a data como obrigatória e só permite avançar após preenchimento.
- Corrigido o auditor compartilhado, que gravava sempre usuário `1`: a autoria agora vem do usuário da sessão JWT ativa e validada. Se o ID não estiver disponível, autenticação e contexto de tenant permanecem compatíveis e o auditor não inventa identidade.
- Sem mudança de endpoint público, schema ou migration.

## Evidências e resultado final

Detalhes de comandos e tempos em `evidencias/execucao-dev.md`; critérios individuais em `matriz-requisitos.csv`.

- DEV: PostgreSQL 16.16; `SELECT 1`; Flyway V386, 31 migrations bem-sucedidas, nenhuma pendente.
- Backend direcionado: `AuditorAwareImplTest`, `JwtAuthenticationFilterTest` e `JwtAuthenticationFilterTrialTest`, **11/11**; 6,677 s. Pacote backend atualizado, **5,415 s**.
- Playwright final em uma execução direcionada: **3/3** (setup de login real + CRUD + smoke); dois cenários de produto aprovados; suíte 39 s, startup/health 84 s, execução do wrapper 125 s. CRUD verificou API e PostgreSQL; smoke cobriu recuperação após 503, acesso anônimo, acessibilidade Axe e reflow.
- O PDF do diagnóstico foi extraído e conferido: contém ID, cliente fictício, placa, chassi, peça, situação e relato atualizado. Capturas e PDF em `evidencias/`.
- Consulta após a execução encontrou zero clientes, veículos, produtos ou diagnósticos com os marcadores das fixtures sintéticas.

## Execuções inválidas e regressão ampla

- Um primeiro reteste iniciou o JAR anterior ao código recém-alterado; o relato de 2.001 caracteres foi gravado. A fixture exata foi removida em transação e verificada. O JAR foi recompilado antes da execução seguinte.
- A primeira execução com JAR correto retornou HTTP 422 para o limite, conforme o contrato `MethodArgumentNotValid`; a expectativa do teste foi corrigida de 400 para 422. Os testes de regra de negócio retornam 400.
- Uma tentativa intermediária não chegou a executar Playwright: processos gerenciados tinham PID zumbi, o setup recebeu `ECONNREFUSED` e os cenários foram ignorados. `scripts/dev/stop.sh` removeu somente os registros de PID que não correspondiam a serviços ativos; a próxima execução iniciou e validou os serviços corretamente.
- A regressão backend ampla foi executada uma vez: **607 testes, 13 falhas, 12 erros, 2 ignorados, 4m05s**. Duas falhas em `JwtAuthenticationFilterTrialTest` eram compatibilidade com fixture sem ID carregado; o filtro foi ajustado para preservar autenticação sem inventar auditor e o conjunto focado passou 11/11. A suíte inteira não foi repetida. Permaneceram resultados em outras áreas: `OrdemServicoTenantIntegrationTest` (1), `EntregaMateriaisTenantIntegrationTest` (1), testes Jasper de Relatórios (9) e `RecursosReferenciaControllerTest` (12 erros `NoSuchMethodError` por incompatibilidade de construtor no teste). Esses módulos não são critérios da tela Diagnósticos; a suíte global permanece não verde e não recebe parecer GO.

## Retomada

Não há controle aplicável pendente para a tela com o código e as evidências atuais. Não repita os dois cenários verdes sem mudança relevante. Se o filtro JWT/auditoria ou as regras de peças/diagnóstico forem alterados, execute novamente os testes direcionados correspondentes. A regressão geral backend precisa ser tratada no escopo dos módulos que falharam; não foi incorporada nesta entrega.

## Git

O commit de implementação, testes e evidências é `850d95df` (`feat(diagnostico): validate rules and audit persistence`). Ele contém somente os arquivos desta tela, a correção compartilhada de auditoria necessária ao controle DIA-06 e a linha 03-oficina da matriz de cobertura. Os demais arquivos sujos do checkout foram preservados fora do commit. Este checkpoint e o estado remoto serão finalizados no commit documental subsequente após a publicação.
