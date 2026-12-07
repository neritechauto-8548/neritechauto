# CT-PAT-005 — Diagnóstico publicado no Portal

**Data:** 07/12/2026
**Branch/base:** `neritech/master`, base `a568ffd8`
**Escopo:** somente expor ao cliente diagnósticos vinculados à sua OS e publicados explicitamente pela oficina.
**Ambiente:** backend Spring Boot de teste, autenticação real e PostgreSQL 16.16 efêmero via Testcontainers; Flyway até V392. Não houve escrita no PostgreSQL DEV persistente nem acesso a HML/PRD.

## Critério e resultado

| Controle | Critério verificável | Resultado |
|---|---|---|
| CT-PAT-005 | O cliente autenticado vê o diagnóstico somente após publicação explícita pela oficina, quando diagnóstico, OS, cliente, veículo e empresa correspondem. Campos internos não aparecem no payload nem na tela. | **APROVADO** — API negou exposição antes da publicação e após revogação/edição; publicação autorizada tornou visíveis somente os campos permitidos; vínculo a veículo de outro cliente recebeu 404. |

## Implementação e persistência

- Migration V392 adiciona estado de publicação e trilha de auditoria. Publicar exige diagnóstico válido associado a OS, cliente e veículo; editar diagnóstico publicado revoga a publicação e registra o motivo.
- Endpoint interno de publicação exige autorização de edição de diagnóstico. A projeção Portal usa DTO allowlist, exige sessão/vínculo ativo e confere empresa, cliente, veículo e OS. Respostas usam `Cache-Control: no-store`.
- Teste de integração verificou persistência dos estados e da auditoria, tentativa sem autenticação, perfil LEITOR sem permissão, diagnóstico sem OS, acesso cruzado, publicação, revogação manual e revogação automática após edição.
- O payload e a tela não expõem causa provável, custos, ferramentas, peças, evidências, testes internos, códigos de falha, mídia ou observações privadas. O contrato legado `aprovado_cliente` não é aceito como prova de publicação.

## Execução e evidências

- `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#diagnosticoSoFicaVisivelAposPublicacaoExplicitaEComProjecaoMinima'` — **1/1 aprovado**, 0 falhas/erros/ignorados; PostgreSQL 16.16/Testcontainers; 37 migrations validadas e V392 aplicada; teste 37,37 s, Maven 44,734 s.
- `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs` — aprovado.
- `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — **1/1 aprovado**, Playwright autenticado no backend real. Abriu `/servicos`, conferiu o diagnóstico publicado e a ausência de nota privada; testou 390 px e 640 px sem overflow horizontal; método 98,07 s, Maven 1m42s.
- `cd PortalCliente && npm run typecheck` — aprovado. `cd FrontEnd && npm run build -- --configuration development` — aprovado em 51,892 s. Permaneceram apenas avisos de depreciação Sass e atualização de baseline browsers.
- Captura autenticada revisada visualmente: [`ui/portal-servicos-diagnostico-publicado.png`](ui/portal-servicos-diagnostico-publicado.png), 1280×720. Exibe a tela “Meus serviços” com diagnóstico sintético publicado, sem conteúdo interno.
- Na primeira execução, foi necessário regenerar o mapeamento explícito do DTO após compilação com MapStruct; a tentativa seguinte ajustou a asserção ao envelope `StandardResponseAdvice`. O teste final passou. Nenhuma correção pendente permanece para este controle.

## Aplicabilidade das 42 seções

- **Aplicáveis:** 01–08, 11–12, 14–27, 30–32 e 36–42, na medida correspondente à regra, backend, autorização, persistência, interface, responsividade, testes e evidências deste controle.
- **Não aplicáveis a CT-PAT-005:** 09–10 (sem entrada de formulário ou documentos); 13 (sem pesquisa/filtros/tabela); 28 (sem critério tipográfico específico); 29 (sem formulário/modal/drawer); 33 (sem meta de benchmark aprovada); 34 (sem provedor externo); 35 (sem relatório/exportação). As exclusões são somente deste controle.

**Limites:** a aprovação cobre publicação e leitura do diagnóstico na página Meus serviços; não homologa os demais dados/estados da OS nem as outras telas do Portal. O backend DEV persistente não pôde ser usado no pré-voo por falta das variáveis `DATABASE_URL_DEV`, `DATABASE_USERNAME_DEV`, `DATABASE_PASSWORD_DEV`, `DATABASE_ALLOWED_HOSTS_DEV` e `DB_NAME_DEV`; Testcontainers forneceu a validação de integração deste controle.
