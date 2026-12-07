# CT-ORC-034 a CT-ORC-036 — rollback, efeitos externos e recusa

- Data: 2026-12-07 UTC; branch `neritech/master`.
- Execução: `JAVA_HOME=/workspace/neritechauto-homologacao/.dev/tools/openjdk21/usr/lib/jvm/java-21-openjdk-amd64 bash scripts/dev/test-backend.sh -Dtest=PropostaOrcamentoWorkflowIntegrationTest`.
- Resultado Surefire na última execução: 2 testes integrados, 0 falhas, 0 erros, 0 ignorados; classe 42,65 s e Maven 48,069 s. PostgreSQL Testcontainers isolado, Flyway V388. Nenhum teste escreveu no banco DEV.

## CT-ORC-034 — falha intermediária

O teste criou uma proposta sintética e instalou temporariamente no PostgreSQL efêmero uma trigger que falha ao inserir o item de serviço com o marcador `CT-ORC-034-falha-intermediaria`. O endpoint chegou à criação/autorização da OS e falhou na gravação do item. A API respondeu HTTP 500; após o rollback, consultas verificaram que não restaram OS, item de serviço nem associação `ordem_servico_id` na proposta. A trigger e sua função de teste foram removidas em `finally`.

**Resultado: APROVADO.**

## CT-ORC-035 — estoque e financeiro

O teste adicionou uma peça de catálogo sintética e saldo inicial de 12 unidades, comparou o saldo e as contagens de `movimentacoes_estoque` e `fin_contas_receber` antes/depois da conversão. O saldo permaneceu em 12 unidades e nenhuma movimentação ou título foi criado. O teste usa DEV isolado em Testcontainers.

**Resultado: APROVADO.** O fluxo converte a proposta em OS sem baixar/reservar estoque e sem criar título financeiro prematuramente.

## CT-ORC-036 — recusa integral

O cliente recusou todos os itens da proposta sintética. A proposta persistiu como `REJEITADO`; tentativa posterior de finalização foi recusada com HTTP 400 e não gerou OS.

**Resultado: APROVADO.**
