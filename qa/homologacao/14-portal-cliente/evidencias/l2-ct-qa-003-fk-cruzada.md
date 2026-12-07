# Evidência L2 — CT-QA-003: chave estrangeira composta de revisão e proposta

- **Data:** 07/12/2026 UTC.
- **Branch/base:** `neritech/master`, commit publicado `fe26d7a0`.
- **Objetivo:** comprovar que uma resposta pública não pode associar uma revisão a uma proposta diferente.
- **Critério de aceitação:** PostgreSQL deve aceitar o par `revisao_id`/`proposta_id` existente e rejeitar o cruzamento entre a revisão da proposta A e a proposta B com violação de FK; nenhuma linha cruzada pode persistir.
- **Execução:** `bash scripts/dev/test-backend.sh '-Dtest=PortalForeignKeyIntegrityTest'` — 1 teste, 0 falhas, 0 erros, 0 ignorados; teste 10,63 s; Maven 15,354 s. PostgreSQL 16.16/Testcontainers validou e aplicou 35 migrations até V390 em 3,068 s.
- **Resultado observado:** a resposta de controle para a proposta/revisão B foi aceita. O insert usando a revisão A junto da proposta B falhou com SQLSTATE `23503`, constraint `fk_propostas_orcamento_resposta_publica_revisao`. PostgreSQL confirmou uma resposta válida e nenhuma para a combinação cruzada.
- **Ambiente:** somente PostgreSQL efêmero de DEV/Testcontainers, com empresa, clientes, veículos e propostas sintéticos. Nenhum ambiente persistente, HML ou PRD foi acessado. Sem alteração de schema ou código de produção.
- **Seções aplicáveis:** 01–07 (critério individual e rastreabilidade); 21 (FK composta PostgreSQL); 37–42 (teste automatizado, fixture, validação, evidência, checkpoint e Git).
- **Não aplicáveis neste controle:** 08–20 (regras e jornada de UI/API não são o objeto do teste); 22–36 (arquitetura da aplicação, sessão, perfis, outros testes multiempresa, LGPD, apresentação, integrações e documentos não alteram a FK testada).
- **Status:** CT-QA-003 `APROVADO`.
- **Próximo controle executável:** CT-QA-004 — unicidade concorrente.
