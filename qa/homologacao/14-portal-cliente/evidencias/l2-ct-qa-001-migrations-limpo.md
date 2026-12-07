# Evidência L2 — CT-QA-001: migrations em banco limpo

- **Data:** 07/12/2026 UTC.
- **Branch/base:** `neritech/master`, commit publicado `f5a2663b`.
- **Objetivo:** verificar que a cadeia Flyway consegue criar o schema do Portal partindo de PostgreSQL vazio.
- **Critério de aceitação:** em PostgreSQL 16 recém-criado, Flyway valida e aplica todas as migrations versionadas até a versão atual, sem baseline/reparo manual; o contexto Spring e a integração que depende do schema inicializam e passam.
- **Evidência reutilizada:** execução final do CT-SEC-003, sem alterações de migrations entre a execução e este registro. O Surefire registrou PostgreSQL 16.16/Testcontainers, schema `public` em `<< Empty Schema >>`, `Successfully validated 35 migrations` e aplicação de 35 migrations até V390. A aplicação Spring iniciou e o teste integrado passou 1/1, sem falhas/erros.
- **Tempos registrados:** migrations 2,884 s; inicialização Spring 29,406 s; método integrado 77,704 s; suíte 113,376 s; comando Maven 120 s.
- **Ambiente:** apenas PostgreSQL efêmero de DEV/Testcontainers. A árvore de trabalho não contém alterações em `backend/src/main/resources/db/migration`. Nenhum ambiente HML/PRD foi acessado.
- **Resultado:** CT-QA-001 `APROVADO`; a cadeia atual reconstrói o schema limpo até V390, utilizado pelo teste integrado real do Portal.
- **Seções aplicáveis:** 01–07 (rastreabilidade e resultado); 19–23 e 25–27 (schema, versões, inicialização e persistência); 36–42 (Testcontainers, reteste, evidência, checkpoint e Git).
- **Não aplicáveis neste controle:** 08–18 (cadastros e regras de domínio não alteram a execução Flyway limpa); 24 (perfis internos não alteram o schema de inicialização); 28–35 (apresentação, relatórios, documentos e experiência não alteram o resultado da migration).
- **Matriz:** total **83/168 critérios aplicáveis aprovados, 84 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles canônicos). O Portal permanece NO-GO integral.
- **Próximo controle executável:** CT-QA-002 — upgrade sintético.
