# CT-PAT-018 — concorrência e versão antiga tratadas

- **Status:** APROVADO.
- **Critério:** chamadas simultâneas de recepção/entrega não podem duplicar eventos ou produzir instantes divergentes; atualização com versão obsoleta deve ser recusada sem sobrescrever a mudança vigente.
- **Teste integrado:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#recepcaoEntregaConcorrentesEAtualizacaoComVersaoAntigaSaoTratadas'` — 1/1 passou; PostgreSQL 16.16/Testcontainers, Flyway V394; método 37,39 s, Maven 45,373 s.
- **Concorrência real:** o teste iniciou pares de requisições HTTP simultâneas ao backend Spring Boot. Duas recepções responderam 200, retornaram o mesmo `recepcaoRealEm` e persistiram um evento `RECEBIDA`. Depois, duas entregas responderam 200, retornaram o mesmo `saidaReal` e persistiram um evento `ENTREGUE`; atividade ficou `CONCLUIDA` e OS `ENTREGUE`.
- **Versão:** uma correção com `versao=0` persistiu e avançou a atividade para versão 1. Uma segunda correção com `versao=0` recebeu 409; a versão e `saida_prevista` da primeira correção permaneceram no PostgreSQL.
- **Ambiente:** requisições autenticadas reais contra o backend de teste; banco efêmero Testcontainers. Sem escrita em DEV persistente, HML ou PRD. Código de produto não foi alterado neste controle.
- **Reteste de regressão após a proteção de associação CT-PAT-020:** o mesmo método passou novamente, 1/1, em PostgreSQL 16.16/Testcontainers, Flyway V394; método 39,55 s, Maven 43,539 s. Concorrência, idempotência e conflito por versão obsoleta continuam válidos após o bloqueio de OS adicionado à edição.
