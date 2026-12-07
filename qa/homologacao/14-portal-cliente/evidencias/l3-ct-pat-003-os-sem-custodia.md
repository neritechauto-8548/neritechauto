# CT-PAT-003 — OS sem custódia não cria recepção

**Data:** 07/12/2026
**Critério:** OS associada a veículo sem atividade/evento de pátio não pode ser apresentada como recepção física.
**Ambiente:** Spring Boot de teste, autenticação Portal real e PostgreSQL 16.16/Testcontainers; Flyway até V391.

## Resultado

**APROVADO.** O cenário criou uma OS para um veículo sem qualquer linha em `patio_atividades`; o endpoint autenticado de recepções do Portal retornou `recepcoes: []`. A resposta preservou apenas a placa e não incluiu número da OS, data de abertura, entrada planejada ou dados internos. A suíte também confirmou que veículo de outra oficina retorna 404.

## Execução

`bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#ordemDeServicoSemAtividadeDePatioNaoCriaRecepcaoNoPortal'` — 1/1 passou; teste 37,91 s, Maven 45,137 s; Flyway aplicou V391 em 3,226 s. PostgreSQL efêmero foi descartado pelo Testcontainers ao final.

## Aplicabilidade do catálogo de 42 seções

- **Aplicáveis:** 01–08, 14–15, 17–27, 36–42, para escopo, regra de custódia, relacionamento entre OS/veículo/atividade, isolamento entre oficinas, API, dados, segurança, execução e evidência.
- **Não aplicáveis a este controle:** 09–13 (sem formulário, máscara, CRUD ou filtro), 16 (não percorre ciclo operacional completo), 28–35 (sem critério visual específico, relatório/exportação ou integração externa). Nenhuma dessas exclusões declara a tela inteira homologada.
