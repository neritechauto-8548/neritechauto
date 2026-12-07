# CT-PAT-010 — Fechamento financeiro não equivale a entrega

**Status: APROVADO.** Uma fatura quitada e seu recebimento financeiro não representam, por si só, a saída física do veículo. O Portal não converte pagamento em evento/etapa de entrega.

## Critério verificável

- Fatura, título e recebimento podem estar pagos para uma OS sem registrar entrega.
- `ordens_servico.data_entrega` permanece nula sem evento real de custódia/saída.
- A API do Portal não infere etapa `ENTREGUE` a partir de estado financeiro.

## Evidência

- `PortalConviteIntegrationTest#recebimentoFinanceiroDaOsNaoGeraEntregaNemEtapaEntregueNoPortal` — **1/1 passou**, PostgreSQL 16.16/Testcontainers e Flyway V392; método 37,19 s, Maven 45,287 s.
- O cenário ligou uma fatura paga e título pago com um recebimento persistido à OS sintética. A consulta confirmou `fin_faturas.status='PAGO'`, uma linha em `fin_recebimentos_titulos`, `ordens_servico.data_entrega IS NULL` e nenhum evento `ENTREGUE`; `GET /v1/portal/servicos/andamentos` autenticado não apresentou uma etapa de entrega e respondeu `no-store`.
- Não houve mudança de produto, migration ou banco persistente DEV/HML/PRD.

## Aplicabilidade e resultado

Seções aplicáveis: 01–08, 11–12, 14–27, 30–32 e 36–42, para integridade da relação financeira/OS, segurança, fonte do estado e validação. Não aplicáveis a este controle: 09–10 (entrada de formulário/documentos), 13 (pesquisa/filtro), 28 (critério tipográfico específico), 29 (formulário/modal), 33 (meta de benchmark), 34 (provedor externo) e 35 (relatório/exportação). As exclusões são somente deste controle.

**Resultado final:** CT-PAT-010 `APROVADO`; pagamento permaneceu independente da custódia. A homologação integral segue **NO-GO**.
