# CT-PAT-019 — falha de sincronização reverte entrega

- **Status:** APROVADO.
- **Critério:** falha ao persistir o evento `ENTREGUE` deve reverter, na mesma transação, a atualização da OS e a conclusão/saída da atividade, preservando registros anteriores válidos.
- **Teste integrado:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#falhaAoGravarEventoDeEntregaReverteOsEAtividade'` — 1/1 passou em PostgreSQL 16.16/Testcontainers, Flyway V394; método 38,76 s, Maven 45,951 s.
- **Falha controlada:** trigger temporário de teste lançou erro ao inserir `ENTREGUE` para a atividade. A API retornou 5xx, conforme esperado.
- **Persistência após rollback:** atividade continuou `ATIVA`, `saida_real IS NULL`, versão 0; OS permaneceu `PRONTO_RETIRADA` com `data_entrega IS NULL`; o evento `RECEBIDA` anterior permaneceu único e nenhum `ENTREGUE` foi gravado. Trigger e função temporários foram removidos em `finally`.
- **Ambiente:** PostgreSQL efêmero Testcontainers. Nenhuma escrita persistente em DEV, HML ou PRD.
