# Checkpoint — Início / Visão Geral

**Status:** PARCIAL — NÃO HOMOLOGADO. 13 de 15 controles aplicáveis aprovados (86,7%); 1 reprovado e 1 bloqueado. 1 controle não aplicável, excluído do denominador. Não declarar 100% enquanto R09 e R12 permanecerem abertos.

**Data:** 06/12/2026 UTC
**Rota:** SaaS `/home` (breadcrumb Visão geral; menu Início)
**Branch:** `neritech/master`
**Skill:** `$neritech-auto` 1.3.1; cinco etapas, critérios aplicáveis do catálogo de 42 seções.

## Estado confirmado e ambiente

- Checkout na branch solicitada. As alterações pré-existentes de Relatórios e outros módulos foram preservadas e não integram esta entrega.
- Cloud conectado; somente DEV foi usado. PostgreSQL 16.16 local em `127.0.0.1:5434/nerisys`, schema `public`, `SELECT 1` aprovado.
- Flyway validou 31 migrations, versão 386, sem pendências. Não foi criada migration.
- Backend Spring Boot e Angular foram iniciados/reutilizados pelo script DEV oficial. Na rodada final: backend/health 29 s, Angular/health 66 s, preparação e testes direcionados 128 s; a suíte Playwright durou 30,3 s. A inicialização reutilizou PostgreSQL e não recriou o banco.
- A configuração persistida da conta QA foi verificada por leitura no PostgreSQL após o cleanup: 1 configuração da conta e 0 ocorrência de `TESTE_MVP_Inicio_`.

## Trabalho desta retomada

- Recuperado o checkpoint antigo da Visão Geral, em vez de reiniciar a homologação. As 46 linhas repetiam 12 IDs e misturavam critérios. A matriz foi normalizada para 16 controles independentes (R01–R16) com critérios observáveis e os cinco status oficiais.
- O catálogo agora informa “Disponível” ou “Indisponível” para cada widget antes da configuração, usando `dadosDisponiveis`.
- Incluído Playwright integrado com autenticação real e PostgreSQL DEV: conteúdo/API, catálogo, teclado e foco, larguras 320/768/1440, criar/ler/editar/reordenar/remover configuração, validar período de sete dias e restaurar o layout original.
- Evidência visual pós-restauração: `evidencias/11-inicio-dev-autenticado-restaurado.png` (SHA-256 `f1fce8cce5bfa2f98179ced946e3800f4af55b44a21dd63c1f3d9b2e616f486e`).

## Testes executados

- Backend direcionado: `DashboardServiceTest` + `DashboardConfiguracaoControllerTest`, 6/6 aprovados, 0 falhas, 0 skips; Maven 19,8 s. Usou Testcontainers isolado.
- Angular direcionado: `dashboard.spec.ts` + `dashboard-preferences.service.spec.ts`, 10/10 aprovados, 0 falhas. Karma usou `/usr/bin/chromium` já instalado. A alteração final do badge foi de template/SCSS; o Angular DEV a compilou e o Playwright final a exercitou.
- Playwright DEV pelo `scripts/dev/test.sh --codex-cloud --saas-only --skip-stripe-health --start --grep @inicio`: setup de autenticação real + 2 cenários da tela, 3/3 aprovados, 0 falhas/skips/flaky. Validou envelope HTTP `{data: ...}`, leitura API, operação UI/DB e cleanup.
- As primeiras execuções direcionadas encontraram seletores/asserções inadequados no teste; foram corrigidos e retestados. O resultado final acima é a rodada aprovada. Nenhuma regressão completa do sistema foi executada porque a mudança ficou restrita ao catálogo do dashboard e o gate final segue bloqueado/reprovado.
- Não houve acesso a HML/PRD, consultas externas, alteração de credenciais ou operações destrutivas.

## Resultado da matriz

- **APROVADO:** R01–R08, R10–R11 e R13–R15 (13 controles).
- **REPROVADO:** R09. Os filtros de domínio são armazenados, mas o componente envia apenas datas ao endpoint. `DashboardController`/`DashboardService` não recebem tipo/situação/seguradora/conta. Além disso, `ContasReceber` não tem vínculo direto a OS; é preciso definir como tratar títulos sem OS antes de filtrar a agregação financeira. Não ampliar o modelo nem presumir semântica.
- **BLOQUEADO:** R12. O inventário contém os caminhos de 43 arquivos em `C:\Users\alexa\OneDrive\...`, ausentes neste workspace. As capturas antigas não substituem comparação 1:1 das fontes.
- **NÃO APLICÁVEL:** R16. Selecionar outra empresa não pertence ao dashboard isolado por tenant e contradiria o escopo da sessão.
- **Controles PENDENTE:** nenhum após a revisão objetiva; os dois gates acima estão classificados conforme a evidência disponível.

## Aplicabilidade das 42 seções

**Aplicáveis (36):** 01 atividade/escopo; 03 execução; 04 ambiente DEV; 05 engenharia reversa; 06 inventário; 07 matriz; 08 regras de métricas; 09 campos do editor; 11 CRUD de preferências; 12 ações; 13 períodos/filtros; 15 dependências de dados; 17 impactos nas consultas; 18 persistência/restauração; 19 backend; 20 APIs; 21 PostgreSQL/Flyway; 22 arquitetura; 23 segurança; 24 autenticação/permissões; 25 isolamento; 26 privacidade/auditoria; 27 UX/UI; 28 tipografia; 29 drawer/editor; 30 estados/feedback; 31 responsividade; 32 acessibilidade; 33 duração/performance; 36 autenticação Playwright; 37 seleção direcionada; 38 massa sintética/cleanup; 39 correção/reteste; 40 evidências; 41 checkpoint/homologação; 42 relatório/commit.

**Não aplicáveis (6):** 02 perfil profissional (a tela não administra cargos/perfis; autorização coberta pela seção 24); 10 máscaras/documentos brasileiros (não há documento editável); 14 ciclo de vida de registros (a tela exibe agregados e não altera OS/títulos); 16 jornada operacional ponta a ponta (recepção, execução e entrega não são ações desta tela); 34 integrações externas (não há chamada externa no fluxo); 35 relatórios/impressão/exportação (a tela não gera artefatos de relatório).

## Próxima retomada

1. Resolver R09 após definir o comportamento para itens financeiros não associados a OS e quais widgets suportam cada dimensão; então adicionar consulta/backend direcionado e teste com massa DEV.
2. Obter as 43 imagens fonte para desbloquear a comparação visual de R12, sem alegar fidelidade a partir das capturas históricas.
3. Reexecutar os testes direcionados desses gates e, se a mudança transversal justificar, executar regressão final do SaaS. Atualizar a matriz e checkpoint antes de publicar.
