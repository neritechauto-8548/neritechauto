# CT-PAT-030 — Comprovante de entrega autorizado

**Data:** 07/12/2026
**Resultado:** APROVADO
**Commit da implementação:** `735c5db3`

## Critério de aceitação

Somente evento físico `ENTREGUE` persistido, com atividade concluída e saída real coerente, no vínculo, cliente, veículo e empresa autorizados, pode ser listado e gerar comprovante PDF. Previsão sem entrega, evento inexistente/de outro tipo, outro veículo ou outra empresa, e sessão ausente não geram o documento. O PDF identifica oficina, veículo, placa, horário real e ID do evento.

## Evidência API e PostgreSQL

`PortalConviteIntegrationTest#comprovanteEntregaPdfExigeEventoDeSaidaRealEVinculoAoVeiculo` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 40,41 s, Maven 49,000 s.

Tentativa de entrega antes da recepção retornou conflito, sem evento `ENTREGUE`; o histórico continuou vazio mesmo com previsão futura. Depois da recepção e entrega registradas pelo fluxo real do Pátio, `patio_atividades.saida_real`, `ordens_servico.data_entrega` e `patio_atividade_eventos.data_cadastro` coincidiram. O histórico autorizado retornou ID e timestamp do evento. O PDF retornou `application/pdf`, assinatura `%PDF-`, anexo, `no-store` e `nosniff`; o texto extraído identificou Neritech Auto, oficina, veículo, placa, instante e evento e indicou origem em entrega física. Evento inexistente, veículo diferente e empresa diferente retornaram 404; sessão ausente retornou 401.

## Evidência ponta a ponta

`PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou 1/1 com login real, Spring, Next.js e Chromium; método 121,9 s, Maven 2 min 10 s. O build isolado do Next passou. Na tela de histórico, três entradas físicas e uma entrega real foram exibidas em seções distintas, cada qual com seu download. O BFF autenticado listou somente um evento de entrega real e entregou o PDF com cabeçalhos privados/no-store, anexo e nosniff.

Captura inspecionada: `evidencias/ui/portal-ct-pat-030-entrega-real.png`.

## Ambiente e integridade

PostgreSQL Testcontainers descartável com migrations até V394. Nenhuma escrita persistente em DEV, HML ou PRD, nenhuma migration nova. As demais capturas foram restauradas ao baseline anterior ao E2E.

## Situação após o controle

CT-PAT-030 aprovado. A matriz registra **119/168 critérios aplicáveis aprovados, 48 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). A homologação integral permanece **NO-GO**. Próximo controle: CT-PAT-031 — Jasper sem dados de outras empresas.
