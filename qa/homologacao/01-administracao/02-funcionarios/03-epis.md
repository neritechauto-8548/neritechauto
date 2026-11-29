# EPIs

- O catálogo persiste nome, CA, categoria, fabricante, tamanho, especificações, descrição e estado ativo.
- A V11 preserva entregas anteriores com quantidade inicial de uma unidade. Novas entregas podem usar lote transacional com chave por item. A lista mostra quantidade entregue e pendente. Funcionários inativos continuam com o histórico acessível para devoluções.
- O painel de movimentos registra devolução, perda, descarte, cancelamento e estorno com quantidade, motivo, autor e horário. O servidor serializa movimentações da mesma entrega e rejeita baixa acima da quantidade pendente. Um estorno referencia o movimento original.
- A validade da entrega é exibida como validade física. O certificado continua identificado pelo número do CA.
- `EpiTenantIntegrationTest` comprovou catálogo, rollback de lote, idempotência, quantidade inválida, devolução acima da pendência, perda, descarte, estornos, cancelamento, acesso nas duas empresas e bloqueio de entrega a inativo. No Chromium, a entrega de três unidades seguida de devolução de duas manteve saldo de uma unidade ao recarregar.
- Pendências incluem substituição vinculada, integração com saldo de estoque, comprovante JasperReports, ciência de recebimento e controle de validade do CA.
