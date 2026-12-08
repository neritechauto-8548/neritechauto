# CT-DOC-008 — Recibos de entrada e entrega sem dados globais

**Status:** APROVADO

**Critério:** os PDFs de entrada/entrega contêm apenas os dados da oficina, evento físico e veículo autorizados; valores de outra empresa e informações internas não podem aparecer.

## Entrada

- Teste direcionado: `PortalConviteIntegrationTest#comprovanteEntradaPdfExigeEventoRealEVinculoAoVeiculo`.
- Resultado: **1 teste aprovado, 0 falhas, 0 erros, 0 ignorados**; método 38,57 s, Maven 47,644 s; PostgreSQL 16/Testcontainers, Flyway até V401.
- O banco recebeu canários no nome de outra oficina e no veículo dessa oficina. O PDF emitido para o evento real autorizado identificou empresa, evento, veículo, placa e horário persistido; a extração confirmou que não continha canários, observação interna ou data prevista. Evento inexistente, veículo diferente, outra oficina e ausência de credencial foram recusados.

## Entrega e integração visual

- `l3-ct-pat-030-comprovante-entrega.md` comprova evento real de saída e download autenticado pelo BFF.
- `l3-ct-pat-031-jasper-sem-dados-alheios.md` comprova por extração do PDF de entrega que canários de outra empresa, marca e modelo não aparecem.
- O serviço de custódia, controller e templates Jasper não mudaram desde esses testes; as evidências de entrega permanecem válidas.

Nenhum código de produção ou ambiente persistente foi alterado para esse controle; o canário foi criado apenas no Testcontainers.
