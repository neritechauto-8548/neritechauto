# CT-PAT-008 — Etapas não aplicáveis omitidas

**Status: APROVADO.** A lista `Meus serviços` omite etapas que não têm a evidência operacional exigida. O cliente vê espera ou execução apenas para estados permitidos, apoiados por seus registros; status customizados não são convertidos em uma etapa indevida.

## Critério verificável

- Aprovação sem decisão vigente, peça sem aprovação do cliente, código customizado com registro de aprovação, execução sem apontamento e execução finalizada não devem gerar cards.
- O retorno deve conter somente os estados respaldados por registros atuais e do vínculo/empresa consultados.
- A página autenticada não deve recriar ou inferir uma etapa a partir de ausência de dados.

## Evidências reaproveitadas

- `PortalConviteIntegrationTest#etapaDeEsperaSoEExibidaQuandoHaRegistroAtivoDeAprovacaoOuPeca` — **1/1 passou**. A resposta teve exatamente os dois estados com prova; aprovação expirada, ausência de aprovação/item, status customizado com registro de aprovação e empresa diversa foram omitidos.
- `PortalConviteIntegrationTest#execucaoSoEExibidaComServicoAprovadoEApontamentoPersistido` — **1/1 passou**. A resposta omitiu OS sem apontamento, com apontamento finalizado e de outra empresa.
- `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` — **1/1 passou**. O usuário autenticado viu apenas os cards com evidência, mais o diagnóstico publicado; nota interna ausente e viewports 390/640 px sem overflow.
- Evidência consolidada em `l3-ct-pat-006-esperas-registradas.md`, `l3-ct-pat-007-execucao-real.md` e `ui/portal-servicos-andamento-validado.png`. Não houve mudança de código após esses testes que possa alterar o critério deste controle.

## Limite e aplicabilidade

Este controle aprova a omissão de etapas sem aplicabilidade/evidência na lista atual. O fallback público `EM_ATENDIMENTO` para fonte de status não mapeada continua sendo verificado separadamente em CT-PAT-026; não se declara esse comportamento coberto aqui.

Seções aplicáveis: 01–08, 11–12, 14–27, 30–32 e 36–42. Não aplicáveis a este controle: 09–10 (entrada de formulário/documentos), 13 (pesquisa/filtro), 28 (critério tipográfico específico), 29 (formulário/modal), 33 (meta de benchmark), 34 (provedor externo) e 35 (relatório/exportação). As exclusões são somente deste controle.

**Resultado final:** CT-PAT-008 `APROVADO`; sem novos testes duplicados. A homologação integral permanece **NO-GO**.
