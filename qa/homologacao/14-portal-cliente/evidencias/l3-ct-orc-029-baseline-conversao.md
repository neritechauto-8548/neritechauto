# CT-ORC-029 — diagnóstico da conversão de orçamento

- Data: 2026-12-07 UTC.
- Escopo: reprodução sintética da transição de proposta aprovada para Ordem de Serviço no baseline e conferência da correção já incorporada.
- Banco: PostgreSQL efêmero Testcontainers; Flyway aplicou as 31 migrations até V386. Nenhuma escrita foi feita no PostgreSQL DEV, HML ou PRD.

## Baseline

- Código da aplicação: `443dfcd25a61f10eeb314f13c786552fae9a6dea` (`443dfcd2`).
- Teste temporário isolado: `PortalProposta422BaselineProbeTest` no worktree descartável `/tmp/neritech-portal-orc-baseline`; o teste não foi incorporado ao produto.
- Execução: `JAVA_HOME=/workspace/neritechauto-homologacao/.dev/tools/openjdk21/usr/lib/jvm/java-21-openjdk-amd64 bash scripts/dev/test-backend.sh -Dtest=PortalProposta422BaselineProbeTest`.
- Fixture criou empresa, cliente, veículo e proposta sintéticos pelo backend. Para isolar a transição de conversão, marcou a proposta e o item como aprovados diretamente no banco efêmero. O teste então chamou o endpoint interno de conversão.
- Resultado final: 1 teste, 0 falhas, 0 erros, 0 ignorados. O baseline respondeu HTTP 422 com a regra “A autorização deve ocorrer após a abertura da ordem” e o banco confirmou zero OS com o marcador do caso.
- A primeira asserção de diagnóstico comparava texto acentuado e falhou por charset incompatível no corpo do MockMvc. Ela foi substituída por asserção do status HTTP e pela consulta de integridade; a execução final passou. O comportamento observado foi 422 em ambas as execuções.

## Correção e reteste existente

- Correção já publicada em `48a7f2f1` (`feat(orcamento): harden proposal workflow`): abre a OS sem pré-aprová-la, chama `ordens.autorizar(...)` após a criação e vincula somente itens aprovados; impede segunda conversão.
- Reteste da versão corrigida: `PropostaOrcamentoWorkflowIntegrationTest` executado em 2026-12-06 17:00 UTC, 1 teste integrado, 0 falhas, 0 erros, 0 ignorados; relatório Surefire local registra 40,767 s. A classe de regras unitárias executada no mesmo lote passou 6/6. Esse relatório antecede a melhoria separada de replay do commit seguinte e não é usado como evidência de idempotência.
- A implementação e a classe de integração permanecem byte a byte iguais às versões testadas em `48a7f2f1` (SHA-256 da classe: `dfbdc7fecc0493db901fe5ee8864e9ec77402f2c39515eebc38e8befb00c1456`). A alteração Portal posterior no filtro JWT afeta apenas rotas `/v1/portal/**`; o teste de conversão usa `/v1/propostas-orcamento/**`. Por isso a evidência de reteste continua aplicável e a suíte não foi repetida.
- A integração validou conversão bem-sucedida, OS autorizada por `APP`, itens aprovados presentes, item recusado ausente, totais e unicidade da OS. A regra de replay foi depois aprimorada e está coberta separadamente em `l3-ct-orc-030-033-conversao-idempotente.md`.

## Parecer do controle

**APROVADO.** O 422 foi reproduzido no baseline e a correção existente tem teste de integração pós-correção aplicável, além de teste unitário direcionado. Este resultado aprova apenas CT-ORC-029; CT-ORC-030 a CT-ORC-036 continuam independentes e pendentes conforme suas próprias exigências.
