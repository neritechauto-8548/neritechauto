# CT-ORC-026 e CT-ORC-027 — recibo durável e PDF autenticado

- Data: 2026-12-07 UTC; branch `neritech/master`.
- Banco de teste: PostgreSQL 16 efêmero via Testcontainers. Flyway validou e aplicou as migrations até V390. DEV persistente, HML e PRD não foram acessados.

## CT-ORC-026 — APROVADO

- **Critério:** consultar o identificador do recibo devolve a revisão, o resultado, a autoria, os itens decididos e os hashes do snapshot e da decisão persistidos, sob o vínculo ativo correspondente.
- **Evidência:** `PortalConviteIntegrationTest.decisaoPortalFicaVinculadaARevisaoAutoriaEChaveIdempotente` consultou a decisão e validou número da revisão, autora, item, status normalizado e SHA-256 de 64 caracteres. A consulta e a decisão usam `Cache-Control: no-store`. Outro vínculo recebeu HTTP 404 para o recibo.
- **Reteste:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#decisaoPortalFicaVinculadaARevisaoAutoriaEChaveIdempotente'` — 1 teste, 0 falhas, 0 erros, 0 ignorados; Maven concluiu em 48,045 s (teste em 41,97 s).

## CT-ORC-027 — APROVADO

- **Critério:** apenas a conta e o vínculo ativos consultam e baixam um PDF legível que identifica o orçamento/revisão, resultado, autoria, itens e totais, recibo e hashes.
- **Evidência:** o teste de integração validou `application/pdf`, `no-store`, `nosniff`, assinatura `%PDF-`, tamanho acima de 1 KB e texto extraído contendo título, orçamento, item, resultado, recibo e os dois hashes. O vínculo de outra oficina recebeu HTTP 404 para JSON e PDF.
- **Playwright autenticado:** `bash scripts/dev/test-backend.sh '-Dportal.playwright.enabled=true' '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1 teste, 0 falhas, 0 erros, 0 ignorados; Maven concluiu em 52,766 s (teste em 48,99 s). Chromium autenticou pelo BFF/Spring real, registrou a decisão, abriu o recibo, baixou o arquivo PDF e confirmou logout revogado.
- **Revisão visual/textual:** o PDF final foi extraído por `pdftotext` e renderizado por `pdftoppm`. Evidências: `ui/portal-orcamento-recibo-real.png`, `ui/portal-orcamento-recibo-real.pdf` e `ui/portal-orcamento-recibo-pdf-render.png`.

## Correções encontradas durante a validação

- A primeira compilação do template encontrou a ordem de bandas Jasper inválida; página/rodapé foi reposicionado antes do resumo.
- A validação de isolamento revelou que o fixture de segunda oficina gerava CNPJ acima do limite da coluna. O dado sintético agora cabe na coluna sem alterar o esquema.
- A inspeção do PDF encontrou título e identificação da revisão ausentes; o cabeçalho foi corrigido e passou a ser verificado por extração de texto. A legenda do subtotal também foi ajustada para não confundir subtotal da revisão com valor aprovado.
- Na primeira asserção textual, o rótulo do hash foi comparado com capitalização diferente da impressa. A asserção foi alinhada ao rótulo e o teste direcionado passou.

## Limites

Esta evidência aprova somente CT-ORC-026 e CT-ORC-027. Outros controles de orçamento, segurança transversal, acessibilidade e regressão final continuam pendentes. A homologação do Portal permanece **NO-GO integral**.
