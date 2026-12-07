# CT-PAT-011 — Pronto para retirada explícito

**Status: APROVADO.** A etapa só é mostrada no Portal quando a OS possui o status persistido `PRONTO_RETIRADA`. O instante apresentado vem dos dados da OS; não é inferido de aprovação, execução ou pagamento, e não é tratado como entrega física.

## Critério verificável

- O catálogo da empresa contém o status ativo `PRONTO_RETIRADA`, provisionado para novas empresas e incluído pela migration V393 para empresas existentes.
- Colaborador com autorização altera explicitamente o status da OS pelo endpoint interno; sessão e vínculo Portal ativos são necessários para a consulta externa.
- O Portal retorna `etapa=PRONTO_RETIRADA` e o horário persistido da OS, restrito ao mesmo vínculo, empresa, cliente e veículo.
- O estado pronto para retirada não preenche `data_entrega` nem gera evento de entrega.

## Evidência

- `PortalConviteIntegrationTest#statusProntoParaRetiradaPersistidoEExibidoSemRegistrarEntrega` — **1/1 passou**, Spring `test`, PostgreSQL 16.16/Testcontainers e Flyway até V393; método 37,24 s, Maven 44,044 s. O teste executou o provisionador, alterou a OS por `PUT /v1/ordens-servico/{id}/status` com usuário ADMIN autenticado, consultou `/v1/portal/servicos/andamentos` com sessão e vínculo e verificou a linha persistida. `data_atualizacao` foi gravada, `data_entrega` permaneceu nula e a sessão ausente recebeu 401.
- `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` — **1/1 passou**, navegador Chromium com autenticação real e PostgreSQL 16.16/Testcontainers; método 92,75 s, Maven 1m37s. A tela `/servicos` exibiu “Pronto para retirada” e a data retornada pelo backend. O teste também validou ausência de dados internos e sem overflow a 390 px e 640 px.
- Captura autenticada revisada visualmente: `evidencias/ui/portal-servicos-andamento-validado.png`.
- Flyway validou e aplicou V393 no PostgreSQL efêmero. Nenhuma gravação persistente foi feita em DEV, HML ou PRD.

## Implementação

- A migration V393 adiciona o status de sistema de forma idempotente às empresas existentes; `StatusOSProvisioner` também o cria para novas empresas.
- A API mantém autorização e escopo multiempresa existentes, projeta somente os campos públicos permitidos e retorna `prontoRetiradaEm` somente quando o código de status atual é `PRONTO_RETIRADA`.
- O contrato estrito do Portal aceita o novo estado e valida o instante. A interface apresenta rótulo e data sem identificar a etapa como entrega.

## Aplicabilidade e resultado

Seções aplicáveis: 01–08, 11–12, 14–27, 30–32 e 36–42, para fonte persistida, autorização, isolamento, privacidade, integridade e validação ponta a ponta. Não aplicáveis a este controle: 09–10 (entrada de formulário/documentos), 13 (pesquisa/filtro), 28–29 (requisito tipográfico específico e formulário/modal), 33 (meta de benchmark), 34 (provedor externo) e 35 (relatório/exportação). As exclusões são apenas deste controle.

**Resultado final:** CT-PAT-011 `APROVADO`; a prontidão está explícita e continua distinta da entrega. A homologação integral do Portal permanece **NO-GO**.
