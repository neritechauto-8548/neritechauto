# CT-ORC-014 e CT-ORC-015 — expiração e cancelamento

- Data: 2026-12-07 UTC; branch `neritech/master`.
- Banco de teste: PostgreSQL 16 efêmero via Testcontainers; Flyway aplicou migrations até V390. DEV persistente, HML e PRD não foram acessados.
- Execução direcionada: `bash scripts/dev/test-backend.sh '-Dtest=PropostaOrcamentoServiceTest,PortalConviteIntegrationTest#expiracaoNoLimiteECancelamentoImpedemDecisaoPortalELegada'` — 2 testes, 0 falhas, 0 erros, 0 ignorados; Maven 42,599 s. A integração levou 37,34 s; o teste de limite exato, 0,019 s.

## CT-ORC-014 — APROVADO

- **Critério:** um link/decisão cujo prazo chegou ao instante atual não pode consultar o conteúdo público nem persistir resposta.
- **Evidência:** o teste unitário valida `expiradoNoInstante` antes, exatamente no limite, depois do limite e com validade ausente. A integração move apenas `propostas_orcamento.token_expira_em` para o instante do limite; mantém imutável a validade copiada para a revisão. O link público GET e POST falharam com HTTP 400; a decisão autenticada no Portal falhou com HTTP 410. As tabelas de resposta pública e decisão Portal permaneceram sem registro para a proposta.

## CT-ORC-015 — APROVADO

- **Critério:** orçamento com status cancelado não aceita resposta por nenhum dos canais.
- **Evidência:** após preparar uma proposta publicada e marcar seu estado como `CANCELADO`, a listagem e o detalhe Portal preservaram esse estado. A tentativa de decisão Portal foi recusada com HTTP 409; a resposta pelo link público foi recusada com HTTP 400. Nenhuma decisão ou resposta foi persistida e o estado permaneceu `CANCELADO`.

## Correção e limite do incremento

- O comparador legado considerava expirado somente um instante estritamente anterior; agora o instante de expiração também é inválido. A mesma regra é usada para consulta do link, resposta e status da proposta.
- A primeira tentativa de fixture tentou alterar `expira_em` da revisão publicada; o trigger a rejeitou como deveria. O cenário foi corrigido para preservar o snapshot/revisão imutável e testar o campo operacional de validade usado pelo endpoint de decisão.
- A evidência cobre somente CT-ORC-014/015. Integridade monetária, concorrência, conversão e regressão final permanecem pendentes.
