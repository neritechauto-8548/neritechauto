# CT-PAT-007 — Execução real exibida

**Status: APROVADO.** A tela `Meus serviços` informa `Em execução` somente quando a OS está nessa etapa, existe serviço aprovado em execução e há apontamento operacional persistido. A data exibida vem do cronômetro da execução, não do relógio do navegador.

## Critério verificável

- O vínculo ativo corresponde à empresa, cliente, veículo e OS consultados.
- A OS não foi entregue e seu código de etapa é `EM_EXECUCAO`.
- Existe item da OS com `status_execucao='EM_EXECUCAO'`, aprovado pelo cliente ou coberto pela aprovação da OS, ligado a apontamento de tipo `EXECUCAO` em estado `EM_EXECUCAO` ou `PAUSADO`.
- A projeção inclui somente número da OS, veículo/placa, etapa e início persistido da execução; não retorna serviço, funcionário, observações ou duração interna.
- Sem apontamento, sem aprovação, apontamento finalizado ou empresa diversa, a etapa não aparece.

## Evidências

- API/DB: `PortalConviteIntegrationTest#execucaoSoEExibidaComServicoAprovadoEApontamentoPersistido` — **1/1 passou**, PostgreSQL 16.16/Testcontainers e Flyway V392; método 40,42 s, Maven 45,108 s. Confirmou a origem do instante em `tempos_execucao.data_inicio`, projeção mínima, autenticação, `no-store`, omissão de OS sem cronômetro, cronômetro finalizado e outra empresa.
- Reteste CT-PAT-006 no endpoint compartilhado: `PortalConviteIntegrationTest#etapaDeEsperaSoEExibidaQuandoHaRegistroAtivoDeAprovacaoOuPeca` — **1/1 passou**, método 37,62 s, Maven 41,586 s.
- E2E autenticado: `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` — **1/1 passou**, método 90,53 s, Maven 1m34s. Login real, status `Em execução`, início real visível, estados de espera e diagnóstico visíveis, anotação interna ausente, sem overflow em 390/640 px. O teste também construiu a aplicação Next.
- Frontend: `npm run typecheck` e `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs` passaram.
- Inspeção visual: `evidencias/ui/portal-servicos-andamento-validado.png`, com as etapas e o horário exibidos sem dados internos.
- A primeira execução da consulta retornou HTTP 500 porque o mapeador lia `execucao_em` sem projetá-lo no `SELECT`; a causa foi corrigida e o teste direcionado passou no reteste.

## Aplicabilidade e resultado

Seções aplicáveis: 01–08, 11–12, 14–27, 30–32 e 36–42, para origem do estado/instante, autorização/isolamento, privacidade, apresentação e teste. Não aplicáveis a este controle: 09–10 (entrada de formulário/documentos), 13 (pesquisa/filtro), 28 (critério tipográfico específico), 29 (formulário/modal), 33 (meta de benchmark), 34 (provedor externo) e 35 (relatório/exportação). As exclusões são somente deste controle.

**Resultado final:** CT-PAT-007 `APROVADO`. Sem alteração de migration ou escrita em banco DEV/HML/PRD; o banco usado foi efêmero do Testcontainers. A homologação integral do Portal permanece **NO-GO**.
