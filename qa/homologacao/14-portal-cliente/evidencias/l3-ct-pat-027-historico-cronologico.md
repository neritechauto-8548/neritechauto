# CT-PAT-027 — Histórico de recepções em ordem decrescente

**Data:** 07/12/2026

**Ambiente:** DEV isolado em PostgreSQL 16.16/Testcontainers; Flyway V394

**Resultado:** APROVADO

## Critério de aceitação

Para um veículo autorizado, a API, o BFF e a tela do Portal devem listar as chegadas físicas em ordem decrescente de `recebidaEm`. Cada horário retornado deve corresponder ao evento `RECEBIDA` persistido. Datas previstas não substituem eventos de recepção.

## Evidência API e persistência

`PortalConviteIntegrationTest#historicoDeRecepcoesPortalListaMaisRecentePrimeiro` passou 1/1. O teste registrou duas recepções em instantes distintos, confirmou a chegada mais recente na primeira posição da resposta autenticada e comparou ambos os horários com `patio_atividade_eventos.data_cadastro`. Duração do método: 39,73 s; Maven: 47,790 s.

## Evidência ponta a ponta

`PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou 1/1 com autenticação real, backend Spring, Next.js e Chromium. O navegador encontrou exatamente dois títulos de recepção visíveis e confirmou que o primeiro `<time datetime>` era mais recente. A resposta BFF continha os mesmos dois eventos, na mesma ordem. Duração do método: 97,82 s; Maven: 1 min 42 s. O build isolado do Next.js executado pelo harness foi concluído com sucesso.

Captura visual inspecionada: `evidencias/ui/portal-patio-recepcao-real.png` — exibe as duas chegadas em ordem decrescente. O teste também confirmou que mídia interna não aparece na página.

## Implementação e ambiente

Não houve alteração de código de produção. As mudanças deste controle são fixtures e asserções de teste, captura de evidência, matriz e checkpoint. O banco foi efêmero e descartado pelo Testcontainers ao fim da execução; nenhuma escrita foi feita em DEV persistente, HML ou PRD.

Uma primeira execução E2E falhou porque um seletor singular correspondia aos dois títulos. O seletor foi corrigido para exigir exatamente dois headings acessíveis; a execução seguinte passou. A captura foi posicionada após as asserções de conteúdo e ordenação e inspecionada.

## Situação após o controle

CT-PAT-027 aprovado. A matriz registra 116/168 critérios aplicáveis aprovados, 51 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados. A homologação integral do Portal permanece **NO-GO**. Próximo controle: CT-PAT-028, observações internas excluídas do Portal.
