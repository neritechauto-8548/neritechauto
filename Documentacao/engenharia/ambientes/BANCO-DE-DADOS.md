# PostgreSQL e Flyway

DEV mantém o database `nerisys`, schema `public`, em loopback na porta 5434. Cada ambiente remoto deve possuir database, usuário, senha, backups e histórico Flyway próprios. Não criar bancos por frontend, Backoffice, fiscal, relatório ou FIPE.

Backup local anterior às mudanças: `%TEMP%\neritechauto-env-audit\nerisys-dev-pre-env-split-20261129.dump` (custom format, SHA-256 `70BEEB06F665A78AA715E0EC2706FE96F0605F63F29F3E22E757852E23BFBD44`). `pg_restore --list` passou e a restauração em uma base temporária foi validada. Antes das migrations: 285 tabelas públicas e 17 migrations concluídas; após aplicar as migrations pendentes ao DEV: 310 tabelas públicas e 29 migrations concluídas, versão `v384`. A contagem comparável de registros por entidade não foi coletada; portanto a preservação é comprovada pelo backup/restauração, execução aditiva do Flyway e health check, mas a comparação registro a registro permanece pendente.

Foram encontrados 12 scripts de migração pendentes no repositório. Todos executaram em sequência com `psql ON_ERROR_STOP` em clone do backup, depois também foram aplicados pelo Flyway no DEV preservado. Um banco vazio descartável completou as 29 migrations até `v384` e iniciou com readiness UP. Nunca executar `clean`, apagar histórico ou restaurar sobre database existente.
