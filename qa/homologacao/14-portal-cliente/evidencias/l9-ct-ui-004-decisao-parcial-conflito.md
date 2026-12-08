# L9 — CT-UI-004: decisão parcial e conflito HTTP 409

**Ambiente:** DEV automatizado, Spring Boot + PostgreSQL 16/Testcontainers
**Branch/base:** `neritech/master` / `5233f8ad`
**Data:** 08/12/2026

## Critério e resultado esperado

Para um orçamento publicado com dois itens, a tela deve apresentar uma falha de concorrência quando a revisão enviada estiver obsoleta, preservar as respostas selecionadas e permitir uma nova tentativa. A tentativa válida seguinte deve exibir o status parcial e o recibo. A resposta autenticada de detalhe deve refletir um item aprovado e outro recusado.

## Evidência

- `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout`: **1/1**, zero falhas, erros ou testes ignorados. A jornada usou login real do Portal, Chromium, Spring Boot local e dados sintéticos.
- A primeira submissão enviou intencionalmente `numeroRevisao` obsoleto à rota BFF. O navegador recebeu **HTTP 409**, a tela mostrou “Os dados foram alterados. Atualize a página e tente novamente.” e manteve as duas opções escolhidas.
- A nova tentativa reutilizou a mesma `Idempotency-Key` e recebeu **HTTP 200**. A interface exibiu “Aprovado parcialmente” e um recibo. O GET autenticado do BFF retornou `PARCIALMENTE_APROVADO` com respostas `APROVADO` e `REJEITADO`.
- As regras de persistência da decisão parcial e de revisão obsoleta em PostgreSQL já eram cobertas pelos controles aprovados CT-ORC-006 e CT-ORC-013, em `l3-ct-orc-003-025-listagem-decisao.md`; não repeti essas provas de API/DB. A jornada nova prova a conexão UI → BFF → API e releitura do estado persistido.
- Execução final: método 104,1 s; Maven 1m53s. PostgreSQL 16.16/Testcontainers; Flyway validou 47 migrations e aplicou até V402. `node --check`, `npm run typecheck` e `git diff --check` nos arquivos de teste passaram. Como nenhum componente de produto foi alterado, o build Next previamente aprovado foi reutilizado.
- Capturas autenticadas inspecionadas: `ui/portal-ct-ui-004-conflito-409.png` e `ui/portal-ct-ui-004-aprovacao-parcial.png`.

## Alterações do lote e tentativas

Somente o fixture Java e o smoke Playwright foram estendidos para fornecer um orçamento sintético independente de dois itens, enviar uma revisão stale uma vez e verificar o retry, o estado e os documentos associados. Não houve alteração de código de produto ou migration.

Execuções intermediárias não foram aprovadas: elas identificaram seletores ambíguos por conta do segundo orçamento/recibo, uma expectativa que ignorava a mensagem segura do BFF e um nome incorreto de coluna na fixture. Cada causa foi corrigida; a execução final passou. Um `git diff --check` global também apontou espaços finais em um PDF binário gerado/alterado durante a suíte; o check direcionado aos arquivos de código passou, e esse PDF não faz parte do lote.

## Status e continuidade

`CT-UI-004` está **APROVADO**. A tela Orçamentos passa a 37/37 CT diretos aprovados. O Portal permanece **NO-GO integral em DEV**: 160/169 controles aplicáveis aprovados (94,7%), 8 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados; 0/7 telas integralmente homologadas. HML e PRD não foram acessados.

As seções da metodologia aplicáveis e não aplicáveis neste lote, com justificativas individuais, estão em `aplicabilidade-l9-42-secoes.csv`. Próximo controle executável pela ordem da matriz: `CT-NOT-005` — preferência operacional respeitada.
