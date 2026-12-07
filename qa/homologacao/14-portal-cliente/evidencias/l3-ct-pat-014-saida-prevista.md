# CT-PAT-014 — saída prevista não é saída real

- **Status:** APROVADO.
- **Critério:** o horário planejado de saída, inclusive quando vencido, não pode preencher saída física, entrega da OS ou evento de custódia; o Portal só pode mostrar a etapa realmente persistida.
- **Fonte/resultado:** a API do Portal projeta `PRONTO_RETIRADA` pelo status atual da OS e não usa `saida_prevista` para inferir recepção/entrega. A atividade de QA teve previsão uma hora no passado, sem evento de recepção ou entrega.
- **Validação API/DB:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#saidaPrevistaVencidaNaoRegistraEntregaOuSaidaFisica'` — 1/1 passou, PostgreSQL 16.16/Testcontainers, Flyway V394; método 37,76 s, Maven 46,215 s. O Portal autenticado retornou apenas `PRONTO_RETIRADA`; a API de recepções veio vazia. PostgreSQL confirmou `saida_prevista < current_timestamp`, `saida_real IS NULL`, `data_entrega IS NULL` e nenhum evento `RECEBIDA`/`ENTREGUE`.
- **Ambiente:** dados efêmeros Testcontainers; sem escrita em DEV persistente, HML ou PRD. Código de produto não foi alterado; não foi repetido o build após essa alteração exclusiva de teste.
