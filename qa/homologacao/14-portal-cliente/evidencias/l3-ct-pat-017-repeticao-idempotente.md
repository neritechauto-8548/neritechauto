# CT-PAT-017 — recepção e entrega repetidas sem duplicar

- **Status:** APROVADO por reutilização de evidências válidas.
- **Critério:** repetir recepção ou entrega da mesma atividade não deve criar segundo evento nem alterar o instante originalmente confirmado.
- **Recepção:** `PortalConviteIntegrationTest#recepcaoFisicaNaoUsaEntradaPlanejadaEPortalExibeSomenteEventoConfirmado` — 1/1 passou no lote CT-PAT-001, PostgreSQL 16.16/Testcontainers, Flyway V391. O teste chamou a rota de recepção duas vezes, obteve o mesmo `recepcaoRealEm` e confirmou um único evento `RECEBIDA`. Evidência: `l3-ct-pat-001-002-004-recepcao-confirmada.md`.
- **Entrega:** `PortalConviteIntegrationTest#entregaRealExigeRecepcaoEProntidaoERegistraInstanteNoPatioENaOrdem` — reteste 1/1 passou em PostgreSQL 16.16/Testcontainers, Flyway V394; método 40,69 s, Maven 47,966 s. Chamadas repetidas mantiveram o mesmo `saidaReal` e um único evento `ENTREGUE`. Evidência: `l3-ct-pat-012-entrega-real.md`.
- **Reutilização válida:** não houve alteração posterior em `registrarRecepcao`, `registrarEntrega` ou nos índices de unicidade que possa invalidar esses resultados.
- **Ambiente:** bancos efêmeros Testcontainers; nenhum dado persistente DEV/HML/PRD alterado. Nenhum teste foi repetido.
