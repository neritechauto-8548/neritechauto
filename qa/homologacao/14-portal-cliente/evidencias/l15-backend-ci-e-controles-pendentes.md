# L15 — Backend CI, notificações de manutenção e gates, 08/12/2026

## Execução de CI

- O commit `703568a9` adicionou a classificação de atualizações de OS `MANUTENCAO` na finalidade existente `MANUTENCAO`, mantendo `REPARO` como `SERVICO`. O primeiro Backend CI (`48074310782`) compilou e executou 698 testes: 1 falha, 0 erros e 6 skips. A falha foi somente a comparação textual do timestamp em `PortalConviteIntegrationTest#comprovanteEntregaPdfExigeEventoDeSaidaRealEVinculoAoVeiculo`: o valor persistido tinha nanos finais `.087310`, e a serialização JSON omitiu o zero final (`.08731`).
- O teste foi corrigido para desserializar o campo e comparar `LocalDateTime`, sem alterar o comportamento do produto. Correção publicada no commit `3f92d741`.
- Backend CI remoto no commit `3f92d741` (`[workflow 48077491944](https://github.com/neritechauto-8548/neritechauto/actions/runs/48077491944)`): **BUILD SUCCESS**, 698 testes, 0 falhas, 0 erros e 6 skips. O runner remoto usou PostgreSQL efêmero/Testcontainers; Docker não foi usado localmente.
- A compilação local de `test-compile` não foi considerada válida: o JDK 21 lançou `AccessDeniedException` ao resolver/fechar JARs do cache Maven em `.dev/cache/maven-repository`. Nenhum teste foi executado localmente nesta tentativa; a suíte completa foi validada no CI remoto.

## CT-NOT-005 — preferência de manutenção

- O tipo de OS `TipoOS.MANUTENCAO` já é uma categoria de domínio. O produtor de atualização de status agora seleciona essa finalidade e título correspondente; os demais tipos, inclusive `REPARO`, permanecem na finalidade `SERVICO`.
- A suíte aprovada contém `statusProntoParaRetiradaDeManutencaoRespeitaPreferenciaEExibidoSemRegistrarEntrega` e `statusDeOSDeReparoUsaPreferenciaDeServico`. Os asserts verificam a categoria no feed e que a preferência EMAIL desabilitada não cria envio operacional; a OS `REPARO` não é classificada como manutenção.
- **Status continua PENDENTE:** a classificação e as preferências foram exercitadas no backend de teste, mas não houve validação contra um provedor SMTP externo nem homologação HML. A restrição desta continuidade é DEV; HML/PRD não foram acessados.

## CT-OPS-001 e CT-OPS-003

- O branch endpoint de `neritech/master` respondeu `protected=false`, `protection.enabled=false` e nenhum check obrigatório. Backend CI passou no commit `3f92d741`; status do Portal Vercel permaneceu `failure` por rate limit, enquanto o status Vercel do sistema estava `success`. O destino externo não foi aberto. **CT-OPS-001 continua PENDENTE** porque o branch não exige checks e o check do Portal não está verde.
- A evidência L10 do teste `notificacoesOperacionaisRespeitamCanaisIdempotenciaERevogacaoPorVinculo` comprova isolamento A/B no feed: mesma conta com dois vínculos, leitura cruzada negada e vínculo B mantido após revogar A. Ela não cobre o isolamento A/B de todas as sete telas e fluxos. **CT-OPS-003 continua PENDENTE** para essa cobertura ampla.

## Outros limites e resultado

- DEV local preservado no perfil `dev`; PostgreSQL `nerisys` local é o banco autorizado. Nenhum banco compartilhado foi criado. Docker não foi usado localmente. Testcontainers só foi executado no GitHub Actions remoto.
- Sem acesso a HML/PRD. CT-OPS-004 continua PENDENTE por limpeza/validação integral e smoke HML; CT-SEC-006 continua BLOQUEADO sem proxy HML verificável; CT-UI-006 e CT-UI-007 continuam PENDENTES pelas superfícies auxiliares e critérios de acessibilidade ainda sem cobertura integral.
- Totais da matriz após reconciliação: **162/169 aplicáveis APROVADOS (95,9%)**, 6 PENDENTES, 1 BLOQUEADO, 2 NÃO APLICÁVEIS e 0 REPROVADOS (171 controles). Design System: 8/128 (6,3%); telas integralmente homologadas: 0/7. Parecer geral DEV permanece **NO-GO**.
