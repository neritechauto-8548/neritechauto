# CT-ORC-017 a CT-ORC-020 — precisão, descontos, totais e snapshot de catálogo

- Data: 2026-12-07 UTC; branch `neritech/master`; base do lote `c8891a65`.
- Banco: PostgreSQL 16 efêmero via Testcontainers; Flyway validou e aplicou 35 migrations até V390. PostgreSQL DEV persistente, HML e PRD não foram usados ou alterados.
- Execução direcionada: `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=false '-Dtest=PortalConviteIntegrationTest#calculosMonetariosRespeitamEscalaPersistenciaEConsistenciaDosTotais+alteracaoDoCatalogoNaoAlteraItemNemSnapshotPublicado,PropostaOrcamentoServiceTest#arredondaLinhaSomaDescontosSemComporELimitaDescontoAoBruto'`.
- Resultado consolidado: 3 testes únicos aprovados (2 integrações PostgreSQL e 1 unitário). A execução combinada inicial levou 45,016 s e terminou com 2 aprovados e 1 falha de fixture; o snapshot foi retestado isoladamente após o ajuste e passou em 41,538 s (teste 35,35 s). Depois da normalização dos totais agregados, os três cenários foram retestados juntos: 3/3 aprovados, sem falhas/erros; Maven 44,634 s, classe integrada 38,93 s.

## CT-ORC-017 — APROVADO

- **Critério:** as casas decimais aceitas devem corresponder à persistência e o valor calculado devolvido deve ser igual ao que o PostgreSQL relê.
- **Evidência:** `quantidade=3, valorUnitario=1,2354, descontoPercentual=10% e descontoValor=0,03` resultou em bruto de `3,71`, desconto de `0,40` e líquido de `3,31`, com duas casas monetárias. Resposta imediata, leitura da API e colunas PostgreSQL coincidiram. Escala adicional em quantidade, preço, percentual e desconto foi rejeitada com HTTP 422; as escalas correspondentes também foram verificadas no DTO de atualização.

## CT-ORC-018 — APROVADO

- **Critério:** desconto percentual e fixo são somados uma vez, sem composição sequencial, e nunca excedem o bruto.
- **Evidência:** o teste unitário comprovou que 10% mais R$ 15 sobre bruto de R$ 100 produz desconto de R$ 25 e líquido de R$ 75. Também comprovou que percentual mais desconto fixo acima do bruto limita o desconto ao valor bruto e zera o líquido. A integração persistiu o desconto combinado da linha fracionada como R$ 0,40.

## CT-ORC-019 — APROVADO

- **Critério:** totais da proposta correspondem à soma de linhas líquidas e aos descontos efetivamente persistidos.
- **Evidência:** a proposta com a linha de R$ 3,31 e a linha preexistente de R$ 125,00 retornou total de serviços e valor total de R$ 128,31, com desconto de R$ 0,40. A soma das linhas e os campos agregados no PostgreSQL corresponderam à resposta da API após releitura.

## CT-ORC-020 — APROVADO

- **Critério:** mudanças posteriores no catálogo não alteram o item nem o snapshot de uma revisão já publicada.
- **Evidência:** um serviço de catálogo (`Diagnostico original`, R$ 40,00) foi incluído com quantidade 2 e publicado. Após alterar cadastro para outro nome e R$ 99,00, o item persistido manteve nome e preço originais; JSON do snapshot e SHA-256 permaneceram idênticos; o detalhe autenticado do Portal continuou exibindo R$ 40,00 por unidade e R$ 80,00 na linha.

## Implementação e tentativa corrigida

- `PropostaOrcamentoService` agora arredonda o bruto da linha para centavos antes de calcular percentual, soma o desconto fixo ao percentual e limita o desconto ao bruto. Os totais somam valores já em centavos.
- Os DTOs de criação e atualização agora rejeitam precisão maior que as colunas correspondentes (quantidade 2, preço unitário 4, percentuais 2 e desconto fixo 2 casas).
- A primeira compilação de testes encontrou uma incompatibilidade genérica em uma lista de fixtures; corrigida antes de iniciar os testes. Na execução inicial, o cenário de catálogo falhou somente pela codificação do texto acentuado da fixture; alterada para ASCII e o reteste direcionado passou. Nenhum critério de produto foi reduzido.
- Escopo desta evidência: cálculos e snapshot do orçamento. CTs de concorrência, demais telas Portal e regressão final continuam pendentes.
