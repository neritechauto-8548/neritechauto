# CT-PAT-015 — evento cronologicamente inválido negado

- **Status:** APROVADO.
- **Critério:** a entrega não pode preceder a recepção física; a API deve recusar a transição inválida e a sequência persistida de eventos deve permanecer cronológica.
- **Validação API/DB:** reteste de `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#entregaRealExigeRecepcaoEProntidaoERegistraInstanteNoPatioENaOrdem'` — 1/1 passou, PostgreSQL 16.16/Testcontainers, Flyway V394; método 40,69 s, Maven 47,966 s. Entrega antes da recepção retornou 409 sem saída/evento; após a recepção, `RECEBIDA.data_cadastro <= ENTREGUE.data_cadastro`. O instante de `saida_real`, `data_entrega` e evento entregue também coincidiu no banco.
- **Reutilização:** a mesma execução cobre CT-PAT-012; a asserção de cronologia foi adicionada ao teste direcionado e o reteste foi executado antes de aprovar este controle. Não houve repetição de suítes não afetadas.
- **Ambiente:** somente PostgreSQL 16 efêmero via Testcontainers; sem escrita em DEV persistente, HML ou PRD. Nenhuma mudança no código de produto neste controle.
