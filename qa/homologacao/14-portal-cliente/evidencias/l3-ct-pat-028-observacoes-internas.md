# CT-PAT-028 — Observações internas não expostas no histórico do Portal

**Data:** 07/12/2026

**Ambiente:** DEV isolado em PostgreSQL 16.16/Testcontainers; Flyway V394

**Resultado:** APROVADO

## Critério de aceitação

Os valores internos de `patio_atividades.observacao_inicial` e `ordens_servico.observacoes_internas` permanecem persistidos, mas não aparecem no JSON do endpoint autenticado de recepções, na resposta BFF ou na tela do histórico. A projeção externa também não expõe os nomes dos campos internos.

## Evidência API e persistência

`PortalConviteIntegrationTest#observacoesInternasDePatioEOrdemNaoSaoExpostasNoHistoricoPortal` passou 1/1. O teste gravou canários distintos nas duas colunas, registrou a recepção física pelo endpoint real do Pátio e consultou `/v1/portal/veiculos/{id}/recepcoes` com vínculo Portal autenticado. O JSON não continha valores nem chaves internas, e as duas notas continuaram iguais às gravações no banco. Duração do método: 40,58 s; Maven: 49,707 s.

## Evidência ponta a ponta

`PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou 1/1 com autenticação real, backend Spring, Next.js e Chromium. O BFF omitiu as notas internas do Pátio e da OS e os nomes de campos privados; o navegador confirmou que nenhum dos canários foi renderizado no histórico. Duração do método: 96,04 s; Maven: 1 min 40 s. O build isolado do Next.js foi concluído com sucesso.

Captura inspecionada: `evidencias/ui/portal-patio-recepcao-real.png`. Ela mostra as chegadas e a mídia publicada sem exibir notas internas.

## Análise e ambiente

`PortalCustodiaService` consulta apenas placa, marca, modelo e instantes de eventos `RECEBIDA`; `PortalHistoricoRecepcoesResposta` e `PortalRecepcaoResposta` limitam os campos serializados. A normalização do BFF também constrói a projeção permitida. Não foi necessário alterar código de produção nem schema.

O banco foi efêmero e descartado pelo Testcontainers. Nenhuma escrita ocorreu em DEV persistente, HML ou PRD. Capturas não relacionadas ao controle foram restauradas ao estado anterior ao E2E.

## Situação após o controle

CT-PAT-028 aprovado. A matriz registra 117/168 critérios aplicáveis aprovados, 50 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados. A homologação integral do Portal permanece **NO-GO**. Próximo controle: CT-PAT-029, comprovante de entrada autorizado.
