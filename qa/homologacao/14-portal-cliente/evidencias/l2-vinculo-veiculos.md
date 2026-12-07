# Evidência L2 — contexto autorizado e listagem de veículos

- **Data:** 07/12/2026 UTC.
- **Banco de teste:** PostgreSQL 16.16 efêmero via Testcontainers; Flyway aplicou V387 e V388. Nenhuma migration ou escrita foi executada no PostgreSQL DEV persistente.
- **Teste direcionado:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#vinculoESeletorNaoConfiavelIsolaVeiculosEEstadosInativosBloqueiamDados'` — 1 teste passou, 0 falhas/erros.
- **Reteste da classe:** `bash scripts/dev/test-backend.sh -Dtest=PortalConviteIntegrationTest` — 4 testes passaram, 0 falhas/erros.
- **Reteste após integrar o commit remoto `71d0dfa7`:** `bash scripts/dev/test-backend.sh '-Dtest=PortalAuthIntegrationTest,PortalConviteIntegrationTest'` — 7 testes passaram, 0 falhas/erros. A retestagem foi necessária porque o commit remoto alterou filtros de tenant e autenticação compartilhados.
- **Correção durante o lote:** a primeira execução da classe encontrou SQLSTATE `42P18` porque o PostgreSQL não podia inferir o tipo do parâmetro nulo em `? IS NULL`. A condição opcional recebeu cast explícito para `text`; o teste direcionado e a classe completa passaram depois da correção.
- **Cobertura comprovada:** autenticação de duas contas obtida pela ativação real de convites; consulta de veículos restrita simultaneamente por empresa e cliente; duas oficinas/contas recebem somente seu próprio veículo; vínculo de outra conta e identificador malformado são recusados; ausência de `X-Portal-Vinculo` é recusada; selecionar vínculo alheio é recusado; suspensão e revogação bloqueiam consultas usando sessão que anteriormente era válida; resposta não serializa o campo de observações.
- **CT aprovados:** CT-ID-016, CT-ID-029, CT-ISO-001, CT-ISO-004 e CT-ISO-005.
- **Limite:** a API de veículos cobre somente resumo paginado; detalhe, histórico, agenda, orçamento, serviços, documentos, perfil, interface do Portal e os demais CT continuam pendentes. Nenhum serviço de aplicação foi iniciado nesta etapa.
