# CT-PAT-029 — Comprovante de entrada autorizado

**Data:** 07/12/2026
**Resultado:** APROVADO
**Commit da implementação:** `fd420993`

## Critério de aceitação

Somente um evento físico `RECEBIDA` persistido, dentro do vínculo ativo, cliente, veículo e empresa autorizados, permite gerar o comprovante de entrada PDF. Previsão sem recepção, outro veículo, outra empresa, evento inexistente e sessão ausente não devem gerar o documento. O PDF deve identificar oficina, veículo, placa, horário físico e evento, sem expor observações internas.

## Evidência API e PostgreSQL

`PortalConviteIntegrationTest#comprovanteEntradaPdfExigeEventoRealEVinculoAoVeiculo` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 39,70 s, Maven 48,129 s.

O teste confirmou que a atividade com previsão futura não aparecia no histórico e não gerava comprovante. Depois do registro real pelo endpoint do Pátio, o histórico retornou o ID e o instante do evento `RECEBIDA` persistido. O PDF retornou `application/pdf`, assinatura `%PDF-`, `Content-Disposition` de anexo, `Cache-Control: no-store` e `X-Content-Type-Options: nosniff`. O texto extraído identificou Neritech Auto, oficina, veículo, placa, horário idêntico ao registro PostgreSQL, ID do evento e origem em recepção física; não continha a observação interna nem a data prevista. ID inexistente, veículo diferente, outra empresa e sessão ausente foram recusados (404/401).

## Evidência ponta a ponta

`PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou 1/1 com autenticação Portal real, backend Spring, Next.js e Chromium; método 98,33 s, Maven 1 min 42 s. O build isolado do Next foi concluído. A tela exibiu dois links de comprovante para as duas recepções físicas reais. O BFF autenticado entregou PDF válido com cabeçalhos privados/no-store, anexo e nosniff; o conteúdo não incluiu o canário de observação interna.

Captura inspecionada: `evidencias/ui/portal-patio-recepcao-real.png`.

## Ambiente e integridade

Dados e migrations executados em PostgreSQL Testcontainers descartável até V394. Nenhuma escrita persistente em DEV, HML ou PRD; nenhuma migration ou segredo foi adicionado. Os demais artefatos de UI foram restaurados ao baseline anterior ao E2E.

## Situação após o controle

CT-PAT-029 aprovado. A matriz registra **118/168 critérios aplicáveis aprovados, 49 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). A homologação integral permanece **NO-GO**. Próximo controle: CT-PAT-030, comprovante de entrega autorizado.
