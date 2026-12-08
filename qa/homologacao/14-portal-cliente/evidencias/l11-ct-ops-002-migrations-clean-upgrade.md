# L11 — CT-OPS-002: migrations limpa e upgrade

- **Data:** 08/12/2026 UTC.
- **Ambiente:** PostgreSQL 16.16 em Testcontainers; somente dados sintéticos.
- **Instalação limpa:** o E2E Spring do lote L10 iniciou em schema vazio, validou 48 migrations e aplicou até V403. Evidência registrada em `l10-ct-not-005-007-notificacoes.md`.
- **Upgrade legado:** `PortalMigrationUpgradeTest#upgradeFromV389BackfillsLegacyDecisionsAndPreservesSourceRows` passou migrando V389→V390 e validando preservação de propostas/itens e os recibos de decisão esperados. O alvo V390 foi explicitado no segundo `Flyway.migrate()` para manter o objetivo do teste independente das migrations adicionadas depois.
- **Upgrade da migration nova:** `PortalNotificacoesMigrationUpgradeTest#upgradeFromV402CreatesNotificationSchemaAndPreservesExistingRows` aplicou V1→V402, inseriu uma empresa sintética e migrou V402→V403. O registro existente permaneceu íntegro; tabela, restrição de idempotência e índice parcial de não lidas foram encontrados.
- **Resultado focado:** `mvn -Dtest=PortalMigrationUpgradeTest,PortalNotificacoesMigrationUpgradeTest test` — 2 testes, 0 falhas/erros/skips; BUILD SUCCESS em 21,542 s.
- **Decisão:** `CT-OPS-002 APROVADO` para a cadeia de migrations Portal verificada em instalação limpa e nos saltos sintéticos registrados. Nenhum banco persistente DEV, HML ou PRD foi modificado.
