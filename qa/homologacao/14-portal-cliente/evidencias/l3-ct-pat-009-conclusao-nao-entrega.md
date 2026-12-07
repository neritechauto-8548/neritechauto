# CT-PAT-009 — Conclusão técnica não equivale a entrega

**Status: APROVADO.** O encerramento técnico de uma OS não cria evento de saída nem preenche a data de entrega. O endpoint de etapas do Portal não representa a OS concluída como entregue.

## Critério verificável

- Uma OS com status que finaliza o fluxo e `data_fim_execucao` persistida continua sem `data_entrega` até haver evento real de entrega.
- Serviço(s) com `status_execucao='CONCLUIDO'` e instante de conclusão não geram, por si só, uma etapa `ENTREGUE`.
- A API do Portal não pode inferir uma entrega a partir do fechamento técnico.

## Evidência

- `PortalConviteIntegrationTest#conclusaoTecnicaDaOsNaoGeraEntregaNemEtapaEntregueNoPortal` — **1/1 passou**, PostgreSQL 16.16/Testcontainers e Flyway V392; método 37,87 s, Maven 45,835 s.
- O teste persistiu OS finalizada, `data_fim_execucao` e item de serviço concluído. Consultas posteriores confirmaram `data_entrega IS NULL` e nenhum evento `ENTREGUE`; `GET /v1/portal/servicos/andamentos` autenticado retornou lista vazia e `Cache-Control: no-store`. A mesma rota sem sessão retornou 401.
- Não houve alteração de produção nem mudança de migration. O resultado é comprovado diretamente em API e PostgreSQL sintético; não afirma que esta tela exiba o histórico de OS já concluídas.

## Aplicabilidade e resultado

Seções aplicáveis: 01–08, 11–12, 14–27, 30–32 e 36–42, para fonte persistida, autorização, integridade, privacidade e validação. Não aplicáveis a este controle: 09–10 (entrada de formulário/documentos), 13 (pesquisa/filtro), 28 (critério tipográfico específico), 29 (formulário/modal), 33 (meta de benchmark), 34 (provedor externo) e 35 (relatório/exportação). As exclusões são somente deste controle.

**Resultado final:** CT-PAT-009 `APROVADO`; conclusão técnica permaneceu separada da custódia/entrega. A homologação integral do Portal segue **NO-GO**.
