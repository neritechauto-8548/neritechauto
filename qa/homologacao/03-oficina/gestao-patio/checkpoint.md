# Checkpoint — Gestão de pátio

## Estado inicial — 04/12/2026

- Alvo principal: rota `/patio`, que carrega `PatioWorkspaceComponent`; branch `neritech/master`, base `516c8d67`.
- Não havia checkpoint ou matriz específicos para o workspace. O `patio.ts` legado em `/patio/operacao` não é uma tela homologada neste recorte; os cartões de OS legados exibidos no workspace e seus links são dependências diretas.
- O workspace inclui visões Kanban, lista, calendário e diário; filtros por texto/status/orçamentista/prazo; cadastro/edição/cancelamento de atividade; OS opcional; detalhes com serviços, observações, mídias e histórico; gestão de situações e diário.
- Dependências diretas: `PatioService`, endpoints `/v1/patio/atividades*`, `/situacoes`, `/diarios` e quadro `/v1/patio`; PostgreSQL e entidades de cliente, veículo, funcionário, status de OS e serviço; criação opcional de OS.
- Permissão da rota: `GERAL_USUARIO` ou `ADMIN`. Escritas e ações usam permissões específicas no backend; não reduzir essas proteções.
- Git preservado: alterações preexistentes em `Backoffice/next-env.d.ts`, `PortalCliente/next-env.d.ts`, `landpage/next-env.d.ts`, `FrontEnd/artifacts/compras-item-*.png` e `Backoffice/tsconfig.tsbuildinfo`; fora do escopo e não incluídas.
- Ambiente DEV: PostgreSQL 16.16 respondeu `SELECT 1`; Flyway V385 sem pendências. No início, health check informou backend indisponível; frontend não estava escutando. Depois, os serviços foram iniciados pelo script oficial DEV sem alteração de configuração.
- Lacunas iniciais: não havia teste Angular dedicado ao workspace nem Playwright do fluxo principal; existem testes backend direcionados para quadro/timer/alertas/ajustes, a validar por execução.
- Inspeção encontrou confirmação nativa `confirm()` na remoção de mídia e confirmação inline no cancelamento de atividade; ambas serão substituídas pelo diálogo global de confirmação antes da homologação da ação.

## Matriz e aplicabilidade

- Os controles estão em [matriz-patio.csv](matriz-patio.csv); todos começam `PENDENTE` até a obtenção de evidência.
- As 42 seções aplicáveis/não aplicáveis, com justificativa, estão em [aplicabilidade-42-secoes.csv](aplicabilidade-42-secoes.csv).

## Próximo passo

Corrigir as confirmações/feedback das ações destrutivas e criar testes direcionados para o workspace; depois validar serviços DEV, persistência, permissões e fluxos autenticados independentes. Atualizar o checkpoint após cada lote estável.


## Checkpoint de execução — 04/12/2026

### Implementado

- Confirmações de cancelamento de atividade e remoção de mídia migradas para o diálogo global; cancelamento envia a versão mostrada, diferencia conflito 409 e mantém o histórico.
- Feedback global de sucesso/erro adicionado às ações de observação, serviço, mídia, diário e movimentação.
- Limite da observação alinhado a 2.000 caracteres do backend; retorno ao calendário Hoje recarrega dados; quadro legado só é consultado na visão Kanban; vídeos MP4 são renderizados com controles.
- Wrapper interno trocado de `<main>` para `<section>` para evitar landmark `main` aninhado no shell; contraste do subtítulo aumentado.
- Adicionados seis testes unitários de workspace e três casos Pátio em Playwright, além do setup de autenticação real usado pela execução.

### Validação e evidências

- Health DEV repetido após os testes: PostgreSQL/Flyway/API/Angular saudáveis (V385, sem migrations pendentes).
- Angular 6/6, Playwright 4/4 incluindo setup de autenticação e backend Pátio relacionado 17/17; tempos e escopo em [execucao-dev.md](evidencias/execucao-dev.md).
- A recompilação adicional do backend não foi viável neste host: há apenas runtime Java 21, sem compilador `javac`; não foi alterada a infraestrutura. O resultado Surefire anterior segue válido para os arquivos backend que não foram modificados.
- Capturas responsivas preservadas em `evidencias/`. Nenhuma gravação Pátio foi realizada nos tenants QA.
- Matriz reavaliada por critério: 14 controles = 2 APROVADOS, 4 PENDENTES, 8 BLOQUEADOS. O detalhe e evidências estão em [matriz-patio.csv](matriz-patio.csv). 100% não atingido, sem declarar homologação integral.

### Ponto de retomada

- Obter/preparar massa DEV QA reversível, com status de OS elegível, atividade, serviço, situação e diário aberto, para validar fluxos de gravação, detalhe, mídia, movimentação, cancelamento e persistência. A API atual não remove situações; evitar semear configuração persistente até haver processo de limpeza aprovado.
- Em seguida, concluir falhas de carga, filtros positivos, escalas/categorias do calendário e drawers; executar regressão final direcionada conforme mudanças e atualizar os controles.

## Checkpoint de retomada — 04/12/2026 (estado atual)

Este checkpoint substitui o ponto de retomada acima. Base: `c0f8fd66` na branch `neritech/master`.

### Concluído nesta retomada

- Health DEV confirmou PostgreSQL 16.16, Flyway V385, Backend e Angular disponíveis.
- Playwright permanente da tela: 6/6; Angular/Karma do workspace: 12/12. Foram atualizadas as capturas de 320, 768 e 1440 px.
- Fluxos autenticados DEV com massa identificável verificaram cadastro sem OS, edição, conflito de versão, filtros, Kanban, calendário, serviços, observações, mídia, diário, situações, confirmação de cancelamento e leitura de persistência. Status de acesso e isolamento entre empresas continuam cobertos.
- As fixtures de QA foram removidas por ID/código exato. PostgreSQL confirmou zero atividades e filhos, situações, diários, status/serviços temporários ou mídias ao final.
- A matriz foi reavaliada por controle independente: 13 `APROVADO`, 1 `BLOQUEADO` (PT-06); ver [matriz-patio.csv](matriz-patio.csv) e [evidencias/execucao-dev.md](evidencias/execucao-dev.md).

### Correções desta retomada

- O formulário de atividade sem OS enviava KM/combustível como propriedades não reconhecidas e recebia HTTP 400. O frontend agora omite esses campos quando a OS está desligada. Datas `datetime-local` são serializadas com segundos.
- O DTO/controller foi atualizado para receber quilometragem não negativa e nível de combustível no caminho de criação com OS vinculada e repassá-los ao serviço.
- A prévia da mídia tentava acessar um endpoint protegido usando `<img src>` sem bearer token e recebia 403. O workspace agora baixa por `HttpClient`, usa URL Blob e revoga o recurso ao remover/fechar.

### Bloqueio e próxima ação

- A compilação Backend falhou porque o `maven-compiler-plugin` não reconhece `release 21` (`error: release version 21 not supported`); o executor não oferece `javac`. Não reconfigurei nem instalei ferramentas no ambiente.
- A alteração do controller não está executada no Backend DEV. Permanecem bloqueados o cadastro com OS vinculada, persistência de KM/combustível e a deduplicação end-to-end entre OS vinculada e atividade. Não declarar homologação integral.
- Retomar quando houver executor com compilador Java 21: compilar o Backend, retestar cadastro com OS e KM/combustível, validar OS legada vinculada no Kanban e executar a regressão Pátio direcionada. As demais evidências permanecem válidas enquanto o código relacionado não mudar.

## Checkpoint de continuidade — atualização 04/12/2026

Este registro substitui o bloqueio PT-06 descrito no checkpoint anterior. Base de trabalho: `c0f8fd66`, branch `neritech/master`.

### Controle retomado e concluído

- O JDK/Javac 21.0.13.1 já provisionado em `.dev/tools/openjdk21` foi usado; compilação e empacotamento do Backend passaram. O novo teste `PatioAtividadeControllerTest` passou 1/1 e comprovou a passagem de quilometragem e nível de combustível do DTO ao serviço.
- No DEV autenticado, o formulário criou atividade com OS vinculada; a leitura da OS e do PostgreSQL confirmou quilometragem `12345` e combustível `3/4`. A API recusou KM negativo com 422 e não persistiu tentativa inválida. O Kanban mostrou exatamente um cartão, sem OS legada duplicada.
- As duas fixtures foram removidas por IDs exatos e endpoints autenticados; as leituras finais retornaram zero atividades/filhos, OS temporárias e status temporários.
- Health final: PostgreSQL 16.16, Flyway V385/30 migrations, Backend e Angular saudáveis. O backend DEV permanece gerenciado com limite de heap apenas no processo atual; nenhum arquivo de configuração foi alterado.
- Regressão Pátio final: Playwright 6/6; Karma workspace 12/12 permanece válida, pois o frontend não mudou nesta retomada. A matriz está em 14/14 controles aplicáveis `APROVADO`, incluindo PT-06.

### Próximo passo

Não há controles técnicos pendentes na matriz atual. Revisar o diff, fazer commit apenas dos arquivos de Gestão de pátio e publicar na `neritech/master`; manter fora do commit as alterações preexistentes de Backoffice, Portal do Cliente, Landing Page e artefatos fiscais.
