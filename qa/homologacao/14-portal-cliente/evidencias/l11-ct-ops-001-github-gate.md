# L11 — CT-OPS-001: gate na branch `neritech/master`

- **Data:** 08/12/2026 UTC.
- **Commit consultado:** `1a088279` (L10 publicado em `origin/neritech/master`).
- **Checks GitHub:** `Vercel – neritechauto-sistema` = `success`; `Vercel – neritechauto_portal` = `failure`. O destino do check Vercel não foi aberto porque esta execução está limitada a DEV; a causa não foi inferida. O Next build local do lote L10 havia passado, mas isso não substitui o resultado publicado.
- **Gatilhos:** `.github/workflows/portal-cliente-quality.yml` atendia somente `feature/develop`; `.github/workflows/backend-ci.yml` somente `master`. A consulta de Actions para evento `push` no commit L10 não encontrou execuções. A listagem de rulesets do repositório retornou `[]`; proteção tradicional da branch não foi confirmada pelo conector disponível.
- **Correção preparada em L11:** incluir `neritech/master` nos eventos `push` e `pull_request` dos workflows de qualidade do Portal e do backend. A validação depende de publicar o commit e consultar os resultados reais; por isso `CT-OPS-001` continua **PENDENTE**.
- **Limite:** não acessamos o deployment Vercel nem alteramos configurações de deploy, HML ou PRD.

## Reteste dos workflows no commit `69a4035a`

- O workflow `Portal do Cliente Quality` (`48039241798`) terminou **success**; instalação, typecheck e build de produção passaram.
- O workflow `Backend CI (sem deploy)` (`48039241936`) falhou em `testCompile`, antes da execução de testes. `RecursosReferenciaControllerTest` ainda invocava um construtor de cinco parâmetros e `importarServicos(entrada)`; o controller agora exige também `ImportacaoExecucaoService` e o argumento opcional `nomeArquivo`.
- A fixture recebeu mock do serviço e o nome sintético `servicos-sinteticos.csv`. Reteste local `RecursosReferenciaControllerTest`: **12/12**; `mvn -DskipTests verify`: BUILD SUCCESS (a etapa usa artefatos de compilação existentes e não substitui o CI limpo).
- Um novo `mvn verify` GitHub após publicar a correção ainda é necessário. A proteção tradicional de `neritech/master` não pôde ser lida pelo conector (HTTP 403 `Resource not accessible by integration`); portanto o gate efetivo permanece sem comprovação e `CT-OPS-001` continua **PENDENTE**.
