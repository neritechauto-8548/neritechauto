# CT-ORC-030 a CT-ORC-033 — conversão válida e idempotente

- Data: 2026-12-07 UTC; branch `neritech/master`.
- Execução: `JAVA_HOME=/workspace/neritechauto-homologacao/.dev/tools/openjdk21/usr/lib/jvm/java-21-openjdk-amd64 bash scripts/dev/test-backend.sh -Dtest=PropostaOrcamentoWorkflowIntegrationTest`.
- Resultado Surefire na última execução: 2 testes integrados, 0 falhas, 0 erros, 0 ignorados; classe 42,65 s e execução Maven 48,069 s. PostgreSQL efêmero Testcontainers com Flyway até V388. O PostgreSQL DEV permaneceu fora do teste.

## Critérios validados no mesmo cenário integrado

- **CT-ORC-030 — fluxo válido:** a proposta aprovada foi convertida por endpoint autenticado; a OS persistida ficou autorizada com `metodo_aprovacao=APP` e `data_aprovacao_cliente` preenchida.
- **CT-ORC-031 — somente aprovados:** a OS contém o serviço aprovado e a peça aprovada; a peça recusada não foi inserida. Os totais da OS correspondem aos itens aprovados.
- **CT-ORC-032 — replay:** chamada repetida para a mesma proposta retorna HTTP 200 com o mesmo identificador de OS. A OS continua única.
- **CT-ORC-033 — concorrência:** duas conversões liberadas simultaneamente para a mesma proposta retornaram o mesmo identificador de OS; consulta ao PostgreSQL confirmou somente uma OS. `buscarParaConversao` mantém bloqueio pessimista no agregado durante a transação.

O segundo teste da classe exercita rollback, ausência de efeitos laterais para item de catálogo e recusa integral; seus resultados estão detalhados em `l3-ct-orc-034-036-integridade.md`.

## Implementação relacionada

`PropostaOrcamentoService.finalizar` retorna a resposta da OS associada quando a proposta já foi convertida. A transação e o bloqueio pessimista serializam as solicitações concorrentes; a segunda chamada lê a associação persistida e não repete efeitos. O teste integrado foi atualizado para executar a corrida e verificar o replay após o primeiro resultado. O caso cobre conversão e persistência, não resolve a ausência de revisões comerciais versionadas nem prova idempotência com payload divergente.
