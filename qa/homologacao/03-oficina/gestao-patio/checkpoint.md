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
