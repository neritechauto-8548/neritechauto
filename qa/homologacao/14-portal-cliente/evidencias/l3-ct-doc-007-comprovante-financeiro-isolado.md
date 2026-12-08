# CT-DOC-007 — comprovante financeiro isolado

- **Data:** 08/12/2026 (UTC).
- **Controle:** CT-DOC-007, requisito RN-PORT-DOC-001 / RN-PORT-DOC-002, decisão D10 / REC-PORT 07.
- **Comando:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#comprovantePagamentoPortalExigeQuitacaoEIsolaClienteEOficina'`.
- **Resultado observado:** Surefire executou 1 teste, 0 falhas, 0 erros e 0 ignorados. O teste iniciou Spring Boot e PostgreSQL 16.16 pelo Testcontainers; Flyway validou 46 migrations e aplicou até V401 no banco efêmero.
- **Listagem/autorização:** somente o pagamento `CONFIRMADO` do cliente e oficina do vínculo aparece. Pagamento `PENDENTE`, pagamento de outro cliente, de outra oficina e leitura sem autenticação não são expostos (404/401 conforme o cenário). A resposta exige sessão e vínculo ativos e tem `Cache-Control: no-store`.
- **PDF:** endpoint dedicado retorna `application/pdf`, `no-store` e `X-Content-Type-Options: nosniff`. A extração do PDF confirmou título, número do pagamento, cliente, PIX e valor; não encontrou observação interna ou conta bancária. Pagamento é consultado com escopo de empresa e cliente; associação de OS/veículo é opcional e, quando existe, também precisa corresponder ao mesmo escopo.
- **Correção aplicada:** a execução direcionada encontrou que as caixas do Jasper com fonte de 14/20 pt não entregavam o título e o valor no PDF. O título e valor foram ajustados para fonte 12 pt e a caixa do título ampliada. O reteste direcionado passou com as duas asserções de conteúdo.
- **Segurança/ambiente:** nenhum endpoint global do Financeiro foi reutilizado; a consulta do Portal restringe empresa, cliente e status quitado. Apenas banco efêmero Testcontainers foi usado; DEV persistente, HML e PRD não foram alterados. Nenhum segredo ou dado real foi incluído.
- **Limite:** teste de integração do backend; este controle não aprova a página Documents no browser nem outras superfícies de tema/acessibilidade.
