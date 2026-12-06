# Grupo 33 — Validação da Curva ABC de estoque

**Data:** 2026-12-06 04:21 UTC
**Branch:** `neritech/master`
**Resultado:** parcial — 18/22 aprovados, 3 bloqueados, 1 reprovado; nenhum controle aplicável pendente.

### Ambiente e integridade

PostgreSQL DEV 16.16 em `127.0.0.1:5434/nerisys`, backend Spring Boot e frontend Angular passaram health checks. PostgreSQL respondeu `SELECT 1`; Flyway confirmou 31 migrations concluídas até versão 386. Nenhuma migration foi executada. O runner reutilizou serviços saudáveis e só o banco DEV. Login Playwright real foi usado.

A fixture temporária continha um grupo, 1.005 produtos, 1.006 movimentos, quatro ordens de serviço, quatro itens de produtos, quatro itens de serviços e quatro clientes. Antes da criação não havia marcadores QA33; após cada execução, o cleanup confirmou zero registros em todas essas tabelas. A tela é somente leitura.

### Resultados confirmados

- **API e regra de negócio:** períodos, categorias Peça/Serviço/Cliente, importância por quantidade/valor, limites A/B/C de 85%/95%, exclusão de ENTRADA, agregação de O.S., parâmetros inválidos e isolamento entre tenants foram exercitados. Admin DEV obteve acesso; anônimo e usuário autenticado sem permissão receberam 403.
- **Interface:** consulta, presets, reset, vazio e erro HTTP 500; CSV BOM/semicolons e neutralização de fórmula; botão de PDF com resposta `application/pdf` e arquivo `%PDF`; Axe sem violações; teclado; oito larguras entre 320 e 1920 px sem overflow.
- **Performance:** 1.000 linhas; API 405 ms e renderização 480 ms, abaixo dos limites de 2.000 e 5.000 ms.
- **PDF com dados:** assinatura, linhas A/B/C e ausência de texto `null` aprovadas. O controle de cabeçalho reprovou: título, empresa, período e total não aparecem na extração real.
- **PDF vazio:** mensagem `Nenhum registro encontrado para os filtros.`, assinatura PDF e ausência de `null` aprovadas. A primeira execução falhou apenas porque o teste esperava uma frase diferente; a asserção foi alinhada ao texto apresentado e o reteste passou.

### Rodada final e status dos controles

A rodada completa dirigida executou o setup de autenticação mais os cinco cenários da tela: **5 passaram e 1 falhou**, em 35,3 s de Playwright; a falha foi exclusivamente o controle do cabeçalho acima. A limpeza foi confirmada em zero.

A matriz contém 22 controles independentes: 18 APROVADOS, 3 BLOQUEADOS (vínculo produto/grupo, política multiempresa e acesso aos arquivos de referência) e 1 REPROVADO (cabeçalho Jasper). Não há PENDENTE aplicável. O seletor de grupos permanece desabilitado porque `produtos` não tem relacionamento persistido com `grupos_pecas`; seleção de empresa adicional continua negada até haver política de autorização explícita.

A reprovação do cabeçalho reproduz a causa Jasper documentada nos Grupos 27–31, que já consumiu três tentativas. Não foi iniciado outro ciclo sem hipótese técnica nova. Os arquivos originais PNG/PDF estão referenciados por caminhos Windows fora do workspace; capturas DEV em 390/1440 px foram guardadas localmente, mas não substituem uma comparação direta.

### Evidências e arquivos

- Matriz: `matriz-requisitos.csv` — controles REL-33.
- Aplicabilidade: `grupo33-aplicabilidade-42-secoes.csv` — 42 seções consideradas como catálogo; não tratadas como 42 etapas indiscriminadas.
- Runner e fixture: `scripts/dev/test-relatorio-curva-abc-estoque.sh`, `fixtures/grupo33-criar.sql`, `fixtures/grupo33-limpar.sql`.
- Testes: `FrontEnd/tests/10-relatorios/central-relatorios/curva-abc-estoque.spec.ts`.
- Artefatos locais fora do commit: `FrontEnd/playwright/artifacts/relatorio-curva-abc-estoque-33-*`.
- Nenhum segredo, credencial, token ou estado de sessão foi adicionado ao commit.

**Próximo grupo:** 34 — Entrega de materiais. Não reexecutar controles aprovados do Grupo 33 sem alteração que os afete.
