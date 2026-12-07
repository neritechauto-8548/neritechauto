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

## Revisão de aplicabilidade — CT-ISO-002 e CT-ISO-003

Revisão em 07/12/2026: o endpoint disponível é somente `GET /v1/portal/veiculos`, com resumo paginado já filtrado por `empresa_id` e `cliente_id`. `PortalVeiculoController` não declara rota `/{id}` e a tela `PortalCliente/app/(portal)/veiculos/page.tsx` renderiza os cartões sem ação ou navegação para detalhe. Não há critério de produto aprovado no repositório que peça detalhe individual do veículo.

Assim, CT-ISO-002 (detalhe de outro cliente na mesma empresa) e CT-ISO-003 (detalhe de outra empresa) são `NÃO APLICÁVEL` para o recurso atual: inexiste ação/endpoint de detalhe a homologar. Isso não amplia o escopo para criar um recurso novo. CT-ISO-001 continua `APROVADO` para a listagem isolada por cliente e empresa; CT-ISO-004/005 continuam aprovados para vínculos/contexto.
