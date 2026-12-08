# CT-DOC-001 — Filtros do hub de documentos

**Status:** APROVADO
**Controle:** CA-DOC-01 · RF-PORT-DOC-001 / RN-PORT-DOC-001
**Objetivo:** confirmar que a pessoa autenticada encontra os comprovantes disponibilizados para seus veículos usando filtros por veículo, tipo, período e texto de busca.

## Critério de aceitação

A lista do Portal deve aplicar cada filtro individualmente e em combinação, limitar os resultados aos documentos existentes dos veículos autorizados, permitir busca por identificador/veículo/placa, paginar os resultados e apresentar ações de visualização e download. Tipo desconhecido ou intervalo de datas invertido deve ser rejeitado; combinação sem correspondência deve retornar lista vazia, sem simular um resultado.

## Implementação avaliada

O hub `/documentos` oferece seleção de veículo e tipo, datas inicial/final e busca textual. O endpoint autenticado `GET /v1/portal/documentos` consulta recibos de aprovação e eventos reais de recepção/entrega sob empresa, cliente e vínculo ativos; os filtros são aplicados na consulta, com paginação limitada. O BFF mantém a sessão no servidor e expõe ações de visualização/download apenas para os tipos de origem suportados. Nenhum documento é criado ou editado pelo Portal.

## Execução e resultado

O teste integrado com Playwright, Chromium, Spring Boot real e PostgreSQL 16/Testcontainers passou **1/1**, sem falhas, erros ou skips:

```text
bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout' '-Dportal.playwright.enabled=true'
```

Flyway validou e aplicou o schema até V400 no banco efêmero; o reteste aprovado levou 110,6 s no método e 1 min 55 s no Maven. A execução verificou os três tipos de documento de fixture, combinação de veículo/tipo/período/busca em um único dia de negócio, faixa válida sem documentos, filtros de tipo, busca sem resultado, rejeição de tipo inválido e de datas invertidas. Também confirmou que outro vínculo ativo não lista nem baixa o recibo da oficina A. A UI autenticada aplicou os filtros, exibiu um comprovante e acionou o download pelo BFF.

A primeira execução após tornar o período específico falhou porque o teste cortava o timestamp serializado em UTC, enquanto o critério usa o dia civil `America/Sao_Paulo`. O teste agora calcula o dia nesse fuso; o reteste acima passou. Não houve defeito no filtro ou alteração de dados persistentes.

O PDF baixado foi reconhecido como PDF 1.5 de uma página, com texto de comprovante de decisão e revisão persistida. Essa validação demonstra que a ação de download funciona para este fluxo; a preservação de arquivo original/versionado é o objeto separado do CT-DOC-002 e não foi aprovada por este controle.

## Evidências

- `evidencias/ui/portal-ct-doc-001-filtros.png` — captura inspecionada da tela com filtros e um resultado correspondente.
- `evidencias/ui/portal-ct-doc-001-comprovante.pdf` — artefato capturado; conteúdo extraído e assinatura PDF conferidos.
- `PortalCliente/app/(portal)/documentos/page.tsx`, rotas BFF de documentos e `PortalDocumentoService` — implementação coberta pelo teste integrado.
- `FrontEnd/playwright/portal-auth-real-smoke.cjs` — asserções da jornada autenticada e dos filtros.

`PortalCliente npm run typecheck`, `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs` e `git diff --check` nos arquivos deste controle passaram; o teste também executou o build isolado de produção do Portal. O `git diff --check` global continua encontrando espaços finais em offsets do PDF de orçamento preexistente e alheio a este lote; os arquivos alheios foram preservados.

## Escopo e ambiente

Aplicáveis: seções 01–07, 09–10, 12–14, 17–23, 25–27, 30, 32, 35–42, relativas a contrato, consulta e origem dos dados, validação dos filtros, autorização/isolamento, interface, navegação, PDF, execução automatizada e evidência. Não aplicáveis a este controle: 08 (cadastro automotivo), 11 (CPF/CNPJ), 15–16 (fluxo operacional), 24 (perfis internos), 28–29 (tipografia/formulário de escrita), 31 (layout em resolução não definida pelo critério), 33 (meta de carga), 34 (provedor externo). As exclusões são somente deste controle.

Somente PostgreSQL efêmero Testcontainers foi usado. Não houve escrita persistente em DEV, HML ou PRD. O parecer integral do Portal permanece **NO-GO** enquanto houver outros controles aplicáveis pendentes ou bloqueados.
