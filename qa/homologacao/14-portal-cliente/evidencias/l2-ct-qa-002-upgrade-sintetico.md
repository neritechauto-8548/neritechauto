# Evidência L2 — CT-QA-002: upgrade sintético V389→V390

- **Data:** 07/12/2026 UTC.
- **Branch/base:** `neritech/master`, commit publicado `4e765846`.
- **Objetivo:** validar a migração com registros preexistentes de decisão de orçamento, cobrindo preservação da origem e backfill público.
- **Critério de aceitação:** em PostgreSQL 16.16/Testcontainers já migrado até V389, aplicar V390; produzir exatamente uma resposta pública para cada proposta antiga aprovada, rejeitada ou parcialmente aprovada, com autor, documento, IP, resultado e itens corretos; não criar respostas para proposta enviada sem decisão ou rascunho; preservar status, revisão e respostas dos itens de origem.
- **Cenário sintético:** empresa, cliente e veículo fictícios; orçamentos aprovados com dois itens aprovados, rejeitado com motivo, parcialmente aprovado com itens aprovados e rejeitados, enviado com item pendente e rascunho com item pendente. As propostas não receberam decisão Portal nem dados externos.
- **Execução final:** `bash scripts/dev/test-backend.sh '-Dtest=PortalMigrationUpgradeTest'` — 1 teste, 0 falhas, 0 erros, 0 ignorados. O PostgreSQL 16.16 validou 35 migrations, aplicou 34 até V389 (2,928 s) e depois aplicou V390 isoladamente (0,017 s). O teste durou 10,91 s; o comando Maven, 15,998 s.
- **Resultado observado:** V390 gravou três respostas únicas. Os resultados foram `APROVADO`, `REJEITADO` e `PARCIALMENTE_APROVADO`; os payloads mantiveram IDs/ordem/decisões/motivos dos itens, além de autor/documento/IP legados. Nenhuma resposta foi criada para o enviado ou rascunho. Comparação antes/depois confirmou status, revisão e contagens/decisões dos itens originais inalterados; as três respostas pertencem à empresa sintética.
- **Tentativa de fixture:** a primeira execução foi interrompida por uma consulta de verificação que usava `max(version)` textual e retornou `9` em vez da versão mais recentemente instalada, V389. A consulta foi corrigida para usar `installed_rank`; o reteste completo passou. Nenhum defeito da migration foi observado.
- **Ambiente:** banco PostgreSQL efêmero de DEV via Testcontainers; nenhum banco persistente, HML ou PRD foi acessado. Sem alteração em migrations de produção.
- **Seções aplicáveis:** 01–07 (escopo e critério); 21 (PostgreSQL/Flyway); 37–42 (teste integrado de persistência, dados sintéticos, reteste, evidência, checkpoint e Git).
- **Não aplicáveis neste controle:** 08–20 (regras de tela, CRUD, APIs e jornadas não fazem parte da migração testada); 22–36 (arquitetura de aplicação, segurança/autorização, perfis, isolamento entre empresas, UI, acessibilidade, integrações externas e documentos não alteram este critério); 39 foi aplicado apenas ao reteste da fixture, sem ciclo de correção de produto.
- **Status:** CT-QA-002 `APROVADO`.
- **Próximo controle executável:** CT-QA-003 — FK cruzada rejeitada.
