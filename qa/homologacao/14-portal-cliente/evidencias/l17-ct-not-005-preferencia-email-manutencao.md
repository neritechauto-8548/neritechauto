# L17 — CT-NOT-005, preferência operacional de manutenção, 08/12/2026

## CI e execução

- Commit `5c4394949e98b26a4f8fb9cdbdad4e5e775f5341` adiciona ao teste de integração do dispatcher o caso de envio operacional EMAIL da finalidade `MANUTENCAO` com a preferência habilitada.
- [Backend CI 48082702534](https://github.com/neritechauto-8548/neritechauto/actions/runs/48082702534): `BUILD SUCCESS`; **698 testes, 0 falhas, 0 erros, 6 skips**. `PortalOutboxDispatcherIntegrationTest`: **5/5, 0 falhas, 0 erros, 0 skips**.
- O job do GitHub Actions executou PostgreSQL/Testcontainers no runner remoto. Não foi usado Docker localmente, nem criado banco compartilhado. Esta alteração não executou teste local nem alterou o banco `nerisys`.

## Cenários cobertos

O método `PortalOutboxDispatcherIntegrationTest#emailOperacionalUsaPreferenciaERevalidaAntesDoDespacho` confirma:

1. Evento `SERVICO` com EMAIL habilitado: outbox `ENVIADA`; MIME contém o destinatário, título padrão e conteúdo operacional.
2. Evento seguinte de `SERVICO`: a preferência EMAIL é desabilitada antes do despacho; o evento termina `CANCELADA` e não cria mensagem SMTP.
3. Evento `MANUTENCAO`: EMAIL é habilitado; dispatcher envia exatamente uma mensagem; MIME contém o título e o conteúdo da manutenção; outbox termina `ENVIADA`.

A suíte também exercita manutenção com EMAIL desabilitado e a classificação de `REPARO` na finalidade `SERVICO` (evidência L15). O produtor de atualização de status usa `TipoOS.MANUTENCAO` para selecionar a finalidade `MANUTENCAO`; os demais tipos, inclusive `REPARO`, permanecem em `SERVICO`.

## Resultado e limites

- `CT-NOT-005` passa **no escopo DEV**: preferências são revalidadas antes do despacho e determinam envio/cancelamento, incluindo manutenção.
- O servidor SMTP é fixture loopback de teste. A evidência não valida configuração de provedor externo, entrega real ou homologação HML/PRD; nenhum desses ambientes foi acessado.
- O restante da homologação integral continua **NO-GO**: 163/169 critérios aplicáveis aprovados; 5 pendentes, 1 bloqueado e 2 não aplicáveis. Telas integrais homologadas: 0/7.

## Evidências relacionadas

- `l10-ct-not-005-007-notificacoes.md` — feed, produtores e preferências operacionais.
- `l15-backend-ci-e-controles-pendentes.md` — classificação de manutenção, EMAIL desabilitado e `REPARO`.
- `../../../../backend/src/test/java/com/neritech/saas/portalCliente/PortalOutboxDispatcherIntegrationTest.java` — cenário de envio e cancelamento.
- [Backend CI 48082702534](https://github.com/neritechauto-8548/neritechauto/actions/runs/48082702534).
