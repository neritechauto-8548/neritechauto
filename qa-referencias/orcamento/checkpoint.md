# Orçamentos — checkpoint de continuidade

Atualizado em 2026-12-06 UTC. Branch `neritech/master`; HEAD inicial deste trabalho `ae2343b1`. Implementação, testes e evidências desta etapa foram commitados em `48a7f2f1` (`feat(orcamento): harden proposal workflow`). O checkout já continha alterações legítimas de Relatórios e Compras; permaneceram fora do commit deste escopo.

## Retomada após publicação

- Reaberto em 2026-12-06 UTC pelo comando `$neritech-auto orçamento`; branch e workspace confirmados em `neritech/master`, HEAD `fd58d1cd`, commit mais recente de checkpoint já publicado no remoto.
- Cloud Environment informa `running/connected`. PostgreSQL respondeu `pg_isready`; consulta DEV confirmou `nerisys`, PostgreSQL 16.16, 31 migrations aplicadas, última `386` e zero proposta com marcador de teste.
- API/Angular continuam sem listeners. Os PIDs antigos `1526331` e `1526440` estão zumbis com exit code 9 (SIGKILL). Logs encerram após a chamada pública de token inválido sem exceção de aplicação; `dmesg` não contém registro de OOM e `memory.events` mantém `oom=44`, `oom_kill=13`. A causa exata não é observável com as ferramentas/runtime atuais.
- O limite de três tentativas consecutivas para a causa de encerramento do runtime foi atingido nas rodadas anteriores. Não reiniciar os serviços nem repetir Playwright enquanto não houver um dado novo de encerramento do processo. A listagem estática de Playwright reconheceu os 4 casos, incluindo setup real, mas isso não substitui execução.
- Dado necessário para desbloquear: log/diagnóstico do provedor que explique o `SIGKILL` dos dois processos, ou garantia runtime de retenção dos serviços com o limite atual de memória. Não há bloqueio no PostgreSQL nem em migrations.

## Escopo preservado

- Listagem: `/orcamento/orcamento`.
- Criar/editar rascunho: `/orcamento/cadastro-orcamento` e `/orcamento/cadastro-orcamento/:id`.
- Resposta pública: `/proposta/:token`.
- Converter aprovação em Ordem de Serviço, dependência direta.
- Não enviar e-mail/WhatsApp real, não alterar `qa-referencias/ordem-servico` e não homologar módulos externos.

## Progresso real

- A matriz mantém 13 controles independentes. Resultado atual: 3 `APROVADO` (ORC-06, ORC-08, ORC-11) e 10 `PENDENTE`. Evidências/lacunas estão em `matriz-requisitos.csv`.
- Backend: 7 testes focados aprovados (1 integração Testcontainers + 6 unitários). Relatórios Surefire locais preservados em `backend/target/surefire-reports/`.
- Playwright da tela: última rodada, com setup de login real, teve 2 aprovados e 2 falhos. Autenticação e fluxo CRUD passaram; o teste público falhou por seletor estrito ambíguo, e o teste de responsividade/Axe não conseguiu abrir a página após o Angular parar.
- Corrigidos os fixtures do teste para gerar placa brasileira de sete caracteres, a expectativa do total geral no estágio de revisão e a limpeza API-first independente da UI. O seletor do erro público foi escopado ao artigo após a execução e ainda precisa de reteste.
- Evidência detalhada: `evidencias/execucao-2026-12-06.md`.

## Ambiente e bloqueio

- DEV continua apontando ao PostgreSQL interno `127.0.0.1:5434/nerisys`; versão 16.16, `SELECT 1` aprovado, 31 migrations Flyway aplicadas, última `386`, nenhuma pendente.
- API e Angular passaram health checks quando iniciados. Após execuções Playwright, ambos foram encontrados encerrados por `SIGKILL` (exit code 9). A memória chegou a ~7,8 GB de 8 GB; os contadores locais OOM não subiram, então a causa exata permanece indeterminada.
- Foram observadas inicializações repetidas de 86–94 s quando os serviços estavam parados. A última tentativa usou limites temporários de heap; a suíte ainda perdeu o Angular antes do terceiro cenário. Para evitar reinicializações sem evidência de estabilidade, não iniciar outra rodada agora.
- PostgreSQL e Cloud runtime continuam disponíveis; no checkpoint, API e Angular estão sem listener. Não recriar banco, trocar ambiente ou descartar registros de histórico.
- Os registros QA sintéticos criados pela spec geraram histórico de cadastro; suas exclusões retornaram HTTP 409 e foram preservadas por integridade. Uma proposta de teste órfã foi removida com filtro por ID, empresa, status e marcador exatos; a consulta final encontrou zero propostas `TESTE_MVP_ORCAMENTO_`.

## Próximas ações ao retomar

1. Diagnosticar a origem do `SIGKILL` com dados do runtime (não presumir que o contador local prova OOM) e estabilizar API/Angular sem alterar HML/PRD ou reconfigurar o ambiente global.
2. Rodar apenas o teste público após a correção de seletor e, se os serviços permanecerem saudáveis, o controle Axe/reflow. O CRUD e a suíte de backend já passaram; não repetir sem alteração que os afete.
3. Avançar os controles pendentes na ordem da matriz: catálogo/campos e regras; edição; resposta pública válida; conteúdo do PDF; permissão; estados vazios/erro; acessibilidade/responsividade.
4. Fazer consultas DEV condicionadas às massas sintéticas para confirmar limpeza/persistência; preservar registros históricos com HTTP 409.
5. Atualizar matriz/checkpoint, executar regressão final somente após os controles direcionados e preparar commit apenas dos arquivos de `orcamento`/testes/backend relacionados e `qa-referencias/orcamento/**`. Não usar `git add -A`.

## Arquivos de referência

- `matriz-requisitos.csv` — resultados por controle.
- `evidencias/aplicabilidade-42-secoes.csv` — critérios aplicáveis e justificativas; WhatsApp externo é o único N/A.
- `evidencias/execucao-2026-12-06.md` — execução, contagens e limites da evidência.
