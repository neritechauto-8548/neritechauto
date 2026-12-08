# Portal do Cliente 2.0 — checkpoint de homologação

## L0 concluído — 06/12/2026

- **Produto/escopo:** APP-003, sete telas aprovadas (Início, Agendamentos, Meus veículos, Meus serviços, Orçamentos, Documentos e Minha conta) e fluxos de autenticação, sessão e vínculo.
- **Fonte funcional/técnica:** Notion oficial, páginas “02. Portal do Cliente” e “Portal do Cliente — jornada externa, contratos e evidência de aprovação”, edição mais recente consultada em 05/12/2026. A revisão 2.0 substitui decisões antigas; 11 decisões, oito ADRs, 44 RF/RN/RNF, 41 CA e 170 CT canônicos preservados. Fonte ainda apresenta metadado de verificação “unverified”; usar como especificação solicitada, não como prova de implementação.
- **Branch/base:** `neritech/master`, HEAD `dcfdc7aa`. Worktree contém alterações legítimas prévias em OS, Relatórios, Compras e outros módulos; foram preservadas e excluídas deste lote. `PortalCliente/next-env.d.ts` já estava modificado por geração Next local e não foi alterado como parte do produto.
- **Ambiente:** Codex Cloud conectado. PostgreSQL DEV local `127.0.0.1:5434/nerisys`, PostgreSQL 16.16, schema public, role postgres; `SELECT 1` e Flyway (31 migrations, V386) confirmados. Leitura do catálogo executada em transação READ ONLY; nenhuma linha de negócio lida e nenhuma escrita/migration executada.
- **AS-IS:** Next.js 16/React 19 e dependências já instalados. Existem rotas legadas de consulta reduzida, login, histórico, OS e checklist compartilhado; não existe shell das sete telas. BFF existente guarda token em cookie HttpOnly, mas o backend atual não possui identidade/sessão segregada de cliente externo nem endpoints Portal. Banco físico não contém tabelas portal/convite/sessão; existem cadastros comerciais, propostas e usuários internos. Não reutilizar JWT/roles de funcionários nem endpoints internos. shadcn/ui ainda não está configurado no Portal.
- **Health:** PostgreSQL/Flyway saudáveis; backend Spring (8080), Angular (4200) e Portal (3001) estavam sem listener. `health.sh --codex-cloud --saas-only` falhou somente no health do backend ausente. Não havia processo Spring ou Next em execução.
- **Ferramentas:** guias locais do Next.js 16 para App Router/BFF/autenticação lidos; Playwright existente no repositório FrontEnd. Skill local `neritech-portal` v2.0.0 e método oficial de 42 seções consultados. Nenhuma skill complementar instalada foi presumida.
- **Matriz canônica:** 170 CT únicos do Anexo B criados em `matriz-rastreabilidade.csv`, todos `PENDENTE` (nenhuma execução nesta linha de trabalho). CT-ORC-029 é diagnóstico inicial sem resultado herdado. Os oito CT-PEX históricos não foram somados ao total vigente.
- **Aplicabilidade:** `evidencias/aplicabilidade-42-secoes.csv`; 42 seções aplicáveis, várias parciais com justificativa de escopo. Não há seção marcada N/A nesta etapa.
- **Sem mutações:** nenhuma alteração de HML/PRD, credenciais, dados DEV, schema, contratos publicados ou envio de e-mail real.

## Gate atual e continuidade

- L0 e L1-A/B/C concluídos; identidade externa, sessão, convites, ativação, aceite e vínculo foram exercitados em PostgreSQL efêmero.
- L2 concluído para o seletor de vínculo e a listagem de veículos. BFF e shell inicial usam a credencial opaca no cookie HttpOnly e encaminham `X-Portal-Vinculo` para nova validação no backend.
- Um fluxo Playwright autenticado cobre login real, deep link, escopo de veículo, contagem no Início, controles do cookie e logout revogado. A evidência não cobre o restante das telas nem isolamento visual entre várias oficinas.
- **Próximo controle:** iniciar a baseline do lote oficial L3 (Orçamentos), começando por CT-ORC-029; preservar a ordem oficial dos lotes subsequentes: L4 custódia, L5 agenda, L6 projeções, L7 documentos, L8 conta/notificações, L9 shell/jornadas e L10 regressão, acessibilidade, performance, segurança e parecer.
- Critério final: 100% dos CT obrigatórios aplicáveis aprovados com evidência reproduzível. Resultado atual: **NO-GO integral**, 17/170 CT aprovados e 153 pendentes.

## Histórico de atividade

| Data | Lote | Resultado |
| --- | --- | --- |
| 06/12/2026 | L0 | Fonte e baseline confirmadas; ambiente DEV identificado; matriz 170 CT e catálogo de aplicabilidade 42 registrados. |
| 07/12/2026 | L1-A | Implementada base isolada de sessão, login, logout, limitação de tentativas e V387 aditiva; 3 testes MockMvc/PostgreSQL Testcontainers aprovados; CT-ID-027 aprovado. Banco DEV não migrado. |
| 07/12/2026 | L1-B | Implementadas emissão com autorização/tenant/versão, outbox criptografado, validação não consumidora e ativação Argon2id; 2 testes aprovados; CT-ID-004 a 007 aprovados. Não houve envio de e-mail nem migration no DEV. |
| 07/12/2026 | L1-C | Implementados aceite autenticado, suspensão/revogação e reautorização explícita; migration V388 permite revogar convite ainda pendente; 3 testes aprovados; CT-ID-008, 015 e 017 aprovados. |
| 07/12/2026 | L2-A | Gate por vínculo ativo e listagem paginada de veículos sob escopo empresa+cliente; 4 testes da classe de integração passaram; CT-ID-016, CT-ID-029, CT-ISO-001, CT-ISO-004 e CT-ISO-005 aprovados. DEV permanece em V386. |

## Checkpoint anterior — 07/12/2026 (antes do BFF/UI e E2E)

- **Branch/base:** `neritech/master`; L2-A implementado, validado e comprometido em `74313339`, com o avanço remoto `71d0dfa7` integrado no merge `844f6b14`. Alterações preexistentes não relacionadas continuam preservadas e não entram nos commits Portal.
- **Ambiente:** PostgreSQL DEV local `127.0.0.1:5434/nerisys` permanece em V386 conforme a última verificação registrada. Nesta retomada, a porta local respondeu; nenhum backend, Angular ou Portal foi iniciado, nenhuma migration foi aplicada e nenhuma linha de negócio do DEV foi consultada ou alterada.
- **Banco isolado:** testes usaram PostgreSQL efêmero Testcontainers; Flyway aplicou V387/V388 em cada execução. A primeira execução encontrou parâmetro nulo sem tipo na busca opcional; o SQL foi corrigido com cast explícito. O teste direcionado passou 1/1, a classe `PortalConviteIntegrationTest` passou 4/4 e o reteste pós-merge das duas classes passou 7/7.
- **Código L2-A:** `/v1/portal/oficinas/{idVinculo}/selecionar` valida vínculo ativo pertencente à conta. `GET /v1/portal/veiculos` exige `X-Portal-Vinculo`, revalida sessão/conta/estado/oficina/cliente a cada chamada e consulta por `empresa_id` e `cliente_id`; resposta é paginada e não define campos de observações privadas. Não há detalhe/histórico nem outras projeções ainda.
- **Evidência e matriz:** `evidencias/l2-vinculo-veiculos.md`; 13/170 CT aprovados e 157 pendentes. CT-ID-016, CT-ID-029, CT-ISO-001, CT-ISO-004 e CT-ISO-005 receberam APROVADO com evidência da suíte; os demais continuam pendentes.
- **Pendências:** BFF ainda usa o contrato legado de token/IDs; nenhuma tela do shell Portal 2.0 ou E2E Playwright foi entregue; recuperação de conta e despacho de e-mail/outbox não estão implementados; ainda faltam as projeções de início, agenda, veículos (detalhe/histórico), serviços, orçamento, documentos e conta, além de acessibilidade e regressão final. O outbox permanece sem envio real.
- **Próximo controle:** adaptar BFF e login à credencial opaca sem expô-la ao JavaScript, propagar o vínculo como seletor não confiável e cobrir o fluxo via navegador; seguir em seguida os dados de serviços/início e os lotes oficiais dependentes.
- **Parecer:** NO-GO integral; 13/170 CT aprovados, 157 pendentes. Sem bloqueio de infraestrutura identificado. Nenhum resultado de HML/PRD foi executado ou alegado.


## Checkpoint atual — 07/12/2026, continuidade Portal 2.0

- **Branch/base:** `neritech/master`; alterações Portal continuam isoladas dos edits preexistentes de OS, Relatórios, Compras e demais áreas. HEAD anterior ao lote: `14855ece`; commit deste lote pendente de gravação/publicação.
- **Ambiente:** PostgreSQL DEV `127.0.0.1:5434/nerisys` preservado em V386 conforme última verificação. Nenhuma migration ou consulta de dados de negócio foi feita no DEV/HML/PRD. Backend real foi iniciado somente no contexto de teste Spring Boot com banco efêmero Testcontainers; Flyway chegou a V388.
- **BFF/UI:** login externo usa `/v1/portal/auth/login`, cookie HttpOnly separado `nt_portal_session`; logout revoga a sessão. Sessão e oficinas normalizadas por allowlist; troca de vínculo revalida no backend; lista de veículos busca e pagina através do mesmo gate. Início exibe contagem da projeção real. `next.config.ts` permite diretório de build e tsconfig isolados para Playwright, evitando conflito com o Next DEV já ativo.
- **CSRF/origem:** valida `Origin`/`Referer` contra host da requisição; fallback exige Fetch Metadata same-origin ou `Content-Type: application/json` (sem CORS/preflight habilitado). Os POSTs sem body enviam explicitamente JSON. Teste tentou Origin atacante e recebeu 403.
- **Correção observada:** o redirect server-side inicial do layout descartava `next`; removi o redirect que impedia `PortalShell` de conservar o path, e o E2E confirmou ida e volta `/veiculos`. O destino `//attacker.invalid` caiu para `/inicio` na origem do Portal.
- **Validação:** `npm run typecheck` passou após as alterações finais. O teste Playwright real e o build Next isolado passaram no comando `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true -Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout`; Surefire registra 1 teste, 0 falhas/erros/skips, classe em 46,05 s (02:09:29–02:10:15 UTC). A captura final é `evidencias/ui/portal-auth-real.png`. O fluxo comprovou login real, cookie Secure/HttpOnly/Lax, resposta de sessão `no-store` sem credencial, contagem 1 igual à listagem de um veículo e revogação no logout. A alteração em `JwtAuthenticationFilter` faz o filtro JWT interno ignorar `/v1/portal/**`; o log desta execução não contém `MalformedJwtException`.
- **Matriz:** 17/170 APROVADOS, 153 PENDENTES. Foram aprovados CT-ID-001, CT-SEC-004, CT-PROJ-001 e CT-UI-002 com `evidencias/l3-portal-e2e.md`. CT-SEC-003 segue pendente porque a prova de origem maliciosa cobre somente o login, não todos os mutadores. Não há aprovação para as demais telas.
- **Pendências:** telas/projeções de agenda, serviços/histórico, detalhe de veículo, orçamentos, documentos e conta; múltiplos vínculos na UI, recuperação, notificações, custódia, acessibilidade, responsividade nas três larguras, segurança completa e regressão. Outbox ainda não despacha email real.
- **Parecer:** NO-GO integral; 17/170 aplicáveis aprovados, 153 pendentes. Nenhum resultado de HML/PRD foi executado ou alegado.

### Continuidade — CT-ORC-029, 07/12/2026 02:30 UTC

- **Branch e commit:** `neritech/master`; checkpoint CT-ORC-029 publicado em `45c1b5d0`. A implementação de idempotência concorrente e a evidência CT-ORC-030 a 033 estão neste lote incremental. Alterações preexistentes de outros módulos permanecem fora do staging.
- **CT-ORC-029:** reproduzido no código baseline `443dfcd2` com PostgreSQL efêmero Testcontainers: conversão respondeu HTTP 422 e não criou OS. A correção já publicada em `48a7f2f1` permanece coberta por integração pós-correção que valida autorização após abertura, somente itens aprovados, valores e unicidade. Evidência detalhada em `evidencias/l3-ct-orc-029-baseline-conversao.md`.
- **Matriz:** CT-ORC-029 passou para APROVADO por evidência reproduzível; total agora 18/170 APROVADOS e 152 PENDENTES. CT-ORC-030 a CT-ORC-036 continuam pendentes individualmente.
- **CT-ORC-030 a CT-ORC-033:** o fluxo de conversão foi endurecido. Proposta já convertida agora devolve a mesma OS; bloqueio pessimista no agregado preserva o resultado sob chamadas simultâneas. Integração Testcontainers passou 1/1 e validou OS autorizada, apenas itens aprovados, replay e duas conversões concorrentes sem duplicar OS. Evidência: `evidencias/l3-ct-orc-030-033-conversao-idempotente.md`.
- **CT-ORC-034 a CT-ORC-036:** falha intermediária confirmou rollback integral; recusa integral não criou OS; peça realista de catálogo preservou saldo de 12 unidades sem movimento de estoque ou título financeiro. Suíte integrada passou 2/2. Evidência: `evidencias/l3-ct-orc-034-036-integridade.md`.
- **Matriz:** CT-ORC-029 a CT-ORC-036 estão APROVADOS; total 25/170 APROVADOS e 145 PENDENTES.
- **Próximo controle:** auditar o contrato de listagem/detalhe de orçamento do Portal e a estrutura de versões. A API comercial de proposta existente não será exposta diretamente; seguir pelo escopo autenticado do Portal e registrar lacunas de versionamento antes de habilitar decisões do cliente.
- **Parecer:** NO-GO integral; continuam faltando 148 controles, incluindo as demais telas e os controles de decisão, revisão, custódia, agenda, documentos, conta, acessibilidade, segurança e regressão. Sem alterações ou testes em HML/PRD.

### Continuidade — Orçamentos somente leitura, 07/12/2026 02:56 UTC

- **Branch/base:** `neritech/master`; último commit publicado `4ce1f154`. A API, BFF, UI de lista/detalhe e teste Playwright desta etapa ainda estão sem commit. `PortalCliente/next-env.d.ts` modificado pela build local permanece fora do lote.
- **Implementação:** `GET /v1/portal/orcamentos` e `GET /v1/portal/orcamentos/{id}` exigem sessão externa e vínculo ativo; query limita empresa+cliente, oculta rascunhos, retorna apenas campos allowlist e `no-store`. BFF usa cookie de sessão no servidor. Portal ganhou navegação, listagem e detalhe de orçamento.
- **Validação:** integração direcionada passou 1/1 com duas oficinas e rascunho invisível. Teste Playwright com Chromium, login Spring real e PostgreSQL Testcontainers passou 1/1; o build Next de produção isolado passou. Capturas: `evidencias/ui/portal-auth-real.png` e `evidencias/ui/portal-orcamentos-real.png`. `npm run typecheck` passou.
- **Matriz:** CT-ORC-001, 002 e 004 APROVADOS por evidência de API e navegador; CT-ORC-003 permanece pendente porque falta cenário com várias páginas. Total 28/170 APROVADOS, 142 PENDENTES.
- **Limites:** esta projeção lê o orçamento comercial atual; não há revisão de negócio/histórico versionado, condições de pagamento nem decisão autenticada por sessão. CT de versionamento, decisão, autoria e comprovante continuam pendentes. Nenhuma escrita em DEV, HML ou PRD.
- **Próximo controle:** adicionar versões imutáveis e registrar autoria de decisão Portal antes de habilitar qualquer ação de aprovação. Depois cobrir paginação/filtros e retestar as rotas de orçamento autenticadas.
- **Parecer:** NO-GO integral. Os resultados deste lote comprovam somente listagem/detalhe e isolamento nos três CT identificados.

### Continuidade — decisões autenticadas e filtros de orçamento, 07/12/2026 03:40 UTC

- **Branch/base:** `neritech/master`; etapa anterior publicada em `441169f9`. Este lote inclui snapshots imutáveis da revisão publicada, decisão Portal vinculada a conta/vínculo/sessão e chave idempotente, filtros de lista, tela de decisão e retestes. Alterações pré-existentes de OS, Relatórios, Compras e outros módulos não foram incluídas.
- **Validação:** `npm run typecheck` passou. Quatro integrações PostgreSQL/Testcontainers passaram (50,284 s), cobrindo filtro/busca/paginação e decisão integral/parcial/recusa, revisão desatualizada, item omitido/duplicado/inválido, dependência peça-serviço, idempotência, conflito de payload, autoria e imutabilidade/hash. O teste direcionado após acrescentar entrada inválida passou 1/1 (41,762 s); a resposta observada para valor inválido é HTTP 422 e nenhum registro de decisão é persistido.
- **Playwright real:** login Spring/Portal, cookie protegido, filtro AGUARDANDO, busca pela placa, detalhe de orçamento, aprovação, recibo e logout revogado passaram 1/1 com Chromium e PostgreSQL efêmero (Maven 52,427 s). O primeiro reteste encontrou seletor ambíguo; o seletor foi limitado ao selo do card e o fluxo completo passou. Evidências visuais atualizadas em `evidencias/ui/portal-auth-real.png` e `evidencias/ui/portal-orcamentos-real.png`.
- **Banco/ambiente:** migrations chegaram a V389 somente em PostgreSQL Testcontainers efêmero. O banco DEV persistente continuou sem migration ou dados de teste; HML/PRD não foram acessados.
- **Matriz:** CT-ORC-003, 005–010, 012–013, 021–022 e 025 foram aprovados com evidência em `evidencias/l3-ct-orc-003-025-listagem-decisao.md`. Total atualizado: **40/170 APROVADOS**, 130 PENDENTES; nenhum controle bloqueado ou não aplicável neste lote.
- **Limitações pendentes:** item pertencente a outra revisão e fluxo de revisão substituta; expiração/cancelamento/substituição; concorrência de decisões e corrida com canal legado; escala/arredondamento/descontos e alteração de catálogo; comprovante consultável/PDF; condições de pagamento não são informadas; demais telas, segurança transversal, acessibilidade e regressão final.
- **Próxima etapa:** decidir e implementar o ciclo explícito de revisão de orçamento, começando pela edição/substituição e invalidação da versão anterior; então cobrir os controles CT-ORC-011/014–020/023–024/026–028. Não declarar o lote de Orçamentos integral até fechar esses controles e limitações aplicáveis.
- **Parecer:** Portal ainda **NO-GO integral**; os 40 controles aprovados têm evidências reproduzíveis, enquanto 130 permanecem pendentes. Nenhum resultado HML/PRD foi alegado.


### Continuidade — revisão substituta de orçamento, 07/12/2026 04:08 UTC

- **Branch/base:** `neritech/master`; base publicada `9608e52d`. Implementação e evidências deste incremento estão prontas para commit incremental. Alterações preexistentes de Relatórios, OS, Compras e demais módulos foram preservadas e ficaram fora do staging.
- **Revisão da proposta:** V390 adiciona estado `EM_REVISAO` e persiste respostas do link público por revisão, com proteção imutável e backfill. A oficina pode revisar uma proposta publicada ainda sem OS; inicia-se com lock pessimista, o token anterior é invalidado e a publicação cria um snapshot/revisão novos. O Portal mostra a revisão em andamento em modo somente leitura. Respostas de recusa aparecem como `RECUSADO`, conforme contrato do Portal.
- **Integração PostgreSQL:** `revisaoSubstitutaPreservaVersaoAnteriorEExigeNovaAutorizacao` e `respostaPublicaPermaneceVinculadaAoSnapshotEVisivelNoPortal` passaram 2/2, sem falhas/erros. O reteste direcionado `propostaPublicaRegistraRespostaEConverteSomenteItensAprovadosUmaVez` passou 1/1, confirmando persistência da resposta parcial e conversão. V390 foi aplicada pelo Flyway no PostgreSQL Testcontainers; nenhuma alteração no DEV/HML/PRD.
- **Playwright:** autenticação real pelo BFF/Spring e Chromium passou 1/1. Foi exercitada listagem com filtro, decisão e recibo, logout revogado, além da tela `EM_REVISAO` sem controles de resposta. Captura: `evidencias/ui/portal-orcamento-em-revisao.png`.
- **Builds:** `PortalCliente/npm run typecheck` passou; `FrontEnd/npm run build` passou em 127,430s. O build mantém avisos de Sass `@import` e limites de tamanho CSS em páginas fora do escopo. `git diff --check` passou.
- **Matriz:** CT-ORC-011, CT-ORC-016 e CT-ORC-028 aprovados com critérios verificáveis e evidência em `evidencias/l3-ct-orc-011-016-028-revisao.md`. Total: **43/170 APROVADOS**, 127 PENDENTES; homologação integral continua NO-GO.
- **Próximo controle:** implementar comprovante durável da decisão vinculado ao snapshot (CT-ORC-026) e gerar/validar PDF legível sob vínculo autorizado (CT-ORC-027). Continuar depois com controles pendentes da tela de orçamento antes de avançar para os lotes Portal seguintes.
- **Limites:** expiração/cancelamento, precisão monetária, concorrência e compatibilização simultânea dos canais público/Portal, comprovante/PDF e demais telas permanecem pendentes. Nenhum resultado HML/PRD foi alegado.


### Continuidade — comprovante durável e PDF autenticado, 07/12/2026 04:35 UTC

- **Branch/base:** `neritech/master`, sobre `b06450a4`. Incremento cobre os CT-ORC-026/027 pendentes; alterações pré-existentes de OS, Relatórios, Compras e outras áreas permanecem fora do escopo.
- **Implementação:** recibo consultável usa snapshot/decisão persistidos e exige escopo ativo (empresa, conta e vínculo); JSON e PDF usam `no-store`. BFF mantém a credencial no servidor, valida vínculo e UUID, valida assinatura/tamanho do PDF e entrega download. A tela mostra itens, decisões, autor, totais e hashes.
- **PostgreSQL/API/PDF:** `decisaoPortalFicaVinculadaARevisaoAutoriaEChaveIdempotente` passou 1/1 (Maven 48,045 s; teste 41,97 s). Valida decisão persistida, recibo, hashes, autoria, item, headers e 404 para outro vínculo; extrai texto do PDF e confere título, orçamento, item, resultado, recibo e hashes. Testcontainers aplicou migrations até V390 em PostgreSQL efêmero.
- **Playwright real:** `playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou 1/1 (Maven 52,766 s; teste 48,99 s). Exercitou autenticação real, decisão, recibo, download PDF, tela de revisão sem ação e logout revogado. Evidências de interface/PDF: `evidencias/ui/portal-orcamento-recibo-real.png`, `.pdf` e `-pdf-render.png`. PDF conferido também por extração e renderização independentes.
- **Diagnóstico e correções:** corrigida ordem de bandas do Jasper; fixture sintético passou a respeitar o limite do CNPJ; cabeçalho ausente foi corrigido e incluído na asserção textual; legenda do subtotal foi esclarecida. Não houve alteração estrutural do banco.
- **Matriz:** CT-ORC-026 e CT-ORC-027 aprovados com critério e evidência individual em `evidencias/l3-ct-orc-026-027-comprovante.md`. Total: **45/170 APROVADOS**, 125 PENDENTES; homologação integral continua NO-GO.
- **Próximo passo:** retomar controles pendentes de orçamento — expiração/cancelamento, revisão e condições monetárias — sem repetir CT aprovados sem mudança de código que os afete. Regressão completa segue reservada ao marco final.
- **Ambientes:** somente PostgreSQL Testcontainers efêmero foi usado. DEV persistente, HML e PRD não foram alterados nem usados para teste.


### Continuidade — expiração e cancelamento de orçamento, 07/12/2026 04:46 UTC

- **Branch/base:** `neritech/master`, após `4c8c977a`. Incremento trata CT-ORC-014/015.
- **Correção:** a validade do link público usava comparação estrita `isBefore`, permitindo igualdade exata. Consulta pública, resposta pública e status agora usam regra comum: nulo ou instante menor/igual ao atual está expirado.
- **Validação PostgreSQL/Testcontainers:** `expiracaoNoLimiteECancelamentoImpedemDecisaoPortalELegada` e `PropostaOrcamentoServiceTest#instanteDeExpiracaoJaNaoEValido` passaram 2/2, sem falhas/erros; Maven 42,599 s. Prazo vencido negou GET/POST públicos (400) e decisão Portal (410), sem gravação. Estado cancelado negou resposta pública (400) e decisão Portal (409), sem gravação. Revisão publicada foi mantida imutável.
- **Matriz:** CT-ORC-014 e CT-ORC-015 aprovados individualmente, com evidência em `evidencias/l3-ct-orc-014-015-expiracao-cancelamento.md`. Total: **47/170 APROVADOS**, 123 PENDENTES; homologação integral segue NO-GO.
- **Próximo passo:** analisar CT-ORC-017/018/019/020 para precisão, arredondamento, descontos e consistência dos totais; depois abordar CT-ORC-023/024 de concorrência e canal legado.
- **Ambientes:** apenas PostgreSQL Testcontainers efêmero; DEV persistente, HML e PRD não foram alterados nem testados.


### Continuidade — CT-ORC-017 a CT-ORC-020, 07/12/2026 05:03 UTC

- **Branch/base:** `neritech/master`, base do lote `c8891a65`. Alterações preexistentes de OS, Relatórios, Compras e artefatos locais continuam preservadas e fora do staging.
- **Implementação:** cálculo da linha arredonda o bruto para centavos antes de aplicar o percentual, soma desconto percentual e fixo uma vez, limita o total ao bruto e persiste valores líquidos em escala 2. DTOs de criação/atualização validam limites de precisão compatíveis com PostgreSQL.
- **Validação:** Testcontainers executou PostgreSQL 16 e Flyway até V390; nenhuma migration/dado foi aplicado no DEV persistente, HML ou PRD. Após a correção da fixture ASCII e normalização dos totais, o reteste conjunto passou 3/3 (2 integrações e 1 unitário), sem falhas/erros; Maven 44,634 s. A execução inicial teve uma falha de fixture, não de comportamento, e foi corrigida; a primeira compilação também exigiu ajuste de tipagem na fixture antes de executar testes.
- **Resultado verificável:** item com quantidade 3, preço 1,2354, 10% + R$ 0,03 gera bruto R$ 3,71, desconto R$ 0,40 e líquido R$ 3,31. Proposta totaliza R$ 128,31 após somar linha anterior de R$ 125; resposta, releitura e DB coincidem. Nome e preço de catálogo alterados após publicação não modificam item, snapshot, SHA nem detalhe no Portal.
- **Matriz/evidência:** CT-ORC-017 a CT-ORC-020 estão `APROVADO`, individualmente, com resultados em `evidencias/l3-ct-orc-017-020-precisao-catalogo.md`. Total: **51/170 APROVADOS; 119 PENDENTES**. A aplicabilidade das 42 seções permanece documentada em `evidencias/aplicabilidade-42-secoes.csv`; este lote consultou as seções de backend, API, PostgreSQL, qualidade, testes e checkpoint, sem ampliar o escopo.
- **Próximo controle:** CT-ORC-023 e CT-ORC-024 — concorrência de decisões Portal e compatibilidade com canal legado.
- **Parecer:** NO-GO integral; demais controles aplicáveis continuam pendentes.


### Continuidade — CT-ORC-023/024 e achado CT-SEC-005, 07/12/2026 05:08 UTC

- **Branch/base:** `neritech/master`; base `3e691e33`. Alterações alheias continuam preservadas e não fazem parte deste lote.
- **Validação de concorrência:** duas chamadas HTTP reais ao backend Spring disputaram a mesma revisão Portal: 200/409 e uma linha/recibo. Em outra fixture, Portal autenticado e resposta pelo link legado foram disparados juntos: exatamente um 200; o perdedor 400/409; soma de registros Portal+legado igual a 1; detalhe Portal mostrou a decisão eficaz. Testcontainers: PostgreSQL 16, Flyway V390; 2/2 testes aprovados, Maven 46,404 s.
- **Segurança:** durante a chamada legada, o log INFO/DEBUG do `TenantInterceptor` exibiu a URI contendo o token efêmero do link. O valor não foi copiado para evidência versionada. CT-SEC-005 foi atualizado para `REPROVADO` com reprodução em `evidencias/l3-ct-sec-005-logs.md`; correção e reteste são o próximo controle prioritário.
- **Matriz:** CT-ORC-023/024 `APROVADO`; CT-SEC-005 `REPROVADO`. Total parcial: 53/170 aprovados, 116 pendentes, 1 reprovado. Evidência de concorrência em `evidencias/l3-ct-orc-023-024-concorrencia.md`.
- **Parecer:** NO-GO integral até correção de segurança e execução dos controles restantes.


### Continuidade — correção CT-SEC-005, 07/12/2026 05:15 UTC

- **Base:** commit publicado `93556091`, branch `neritech/master`.
- **Causa/correção:** o interceptor de tenant registrava `getRequestURI()` bruto, expondo links públicos com token em INFO/DEBUG. Agora o roteamento continua usando o URI original e todos os logs usam uma cópia que mascara tokens dos links públicos de propostas e inspeções como `[redacted]`.
- **Validação:** Testcontainers PostgreSQL 16, Flyway V390. Reteste direcionado do `TenantInterceptorTest` e da pipeline Spring GET/POST do link público passou 2/2, sem falhas/erros; Maven 42,413 s, classe integrada 36,24 s. Captura do logger confirmou ausência do token bruto. A busca de endpoints `@PathVariable token` confirmou as duas famílias cobertas. Nenhuma escrita/migration em DEV persistente, HML ou PRD.
- **Matriz/evidência:** CT-SEC-005 alterado de `REPROVADO` para `APROVADO`, com histórico da reprodução e reteste em `evidencias/l3-ct-sec-005-logs.md`. Total parcial: **54/170 APROVADOS, 116 PENDENTES, 0 REPROVADOS**.
- **Próxima pendência:** retomar o restante do lote Orçamentos e então avançar às telas e controles Portal ainda pendentes; o Portal continua NO-GO integral.


### Continuidade — CT-ID-002 e auditoria do lote Identidade, 07/12/2026 05:22 UTC

- **Base:** commit publicado `ea183ad5`, branch `neritech/master`.
- **CT-ID-002:** a API negou credencial incorreta com HTTP 401 e manteve contadores persistidos; Playwright real confirmou mensagem neutra, permanência em `/login` e ausência do cookie de sessão. O E2E completo prosseguiu com login válido, fluxo Portal e logout revogado. Evidência em `evidencias/l1-ct-id-002-credencial-invalida.md`.
- **Retestes:** execução API/DB direcionada passou 2/2 (Maven 56,958 s); Playwright passou 1/1 (teste 49,40 s; Maven 53,312 s). A primeira tentativa E2E encontrou apenas ambiguidade no seletor por causa do anúncio de rota Next; seletor ajustado para `.alert-error` e reteste aprovado.
- **CT-ID-011/014:** a integração atual comprovou API/DB de aceite de conta existente sem alterar o hash da senha e rejeição de identidade diferente sem consumir o convite. Mantidos `PENDENTE` porque o Portal ainda não oferece tela de convite/aceite no navegador, exigida pela camada E2E registrada na matriz.
- **Banco:** PostgreSQL 16.16 efêmero via Testcontainers; Flyway V390. Nenhuma escrita ou migration em DEV persistente, HML ou PRD.
- **Matriz:** CT-ID-002 atualizado para `APROVADO`; total **55/170 APROVADOS, 115 PENDENTES, 0 REPROVADOS**. O lote Identidade permanece aberto.
- **Próximo controle:** implementar a jornada de convite no Portal para suportar ativação e aceite autenticado de conta existente; retestar CT-ID-011/014 no navegador antes de avançar os demais controles pendentes de Identidade.
- **Parecer:** NO-GO integral; os demais controles aplicáveis continuam pendentes.


### Continuidade — jornada de aceite de convite, 07/12/2026 05:32 UTC

- **Implementação:** criada a rota `/convite` e BFF para validar, ativar e aceitar convite. Token chega no fragmento, é lido no browser e removido da URL; BFF valida origem e formato, a credencial permanece em cookie HttpOnly e convite de conta existente exige autenticação. A tela trata identidade destinatária diferente e permite trocar de conta.
- **API/DB:** o teste existente de múltiplos vínculos foi fortalecido para comparar o hash da senha antes/depois. Identidade errada recebeu 403 e não consumiu o convite; a conta convidada aceitou e a senha permaneceu idêntica.
- **E2E real:** Chromium abriu o convite, confirmou formulário de autenticação, tentou a conta errada, encerrou aquela sessão e aceitou com a conta destinatária. A sessão Portal final foi autenticada e o PostgreSQL confirmou `CONSUMIDO`. Testcontainers PostgreSQL 16.16, Flyway V390; 1/1 passou (teste 54,48 s; Maven 58,096 s), incluindo build isolado do Next. A primeira execução expirou aguardando redirecionamento; foi adicionada sincronização às respostas BFF e o reteste passou.
- **Verificações:** `PortalCliente/npm run typecheck`, `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs` e `git diff --check` passaram.
- **Matriz/evidência:** CT-ID-009, CT-ID-011 e CT-ID-014 aprovados com critérios independentes em `evidencias/l1-ct-id-009-011-014-jornada-convite.md`. Total: **58/170 APROVADOS, 112 PENDENTES, 0 REPROVADOS**.
- **Próxima pendência:** CT-ID-003 — provar que e-mail coincidente entre cadastro interno e Portal não confere autoridade interna; continuar depois com concorrência de convites e as demais pendências aplicáveis.
- **Ambientes:** somente PostgreSQL efêmero. DEV persistente, HML e PRD não foram usados.
- **Parecer:** NO-GO integral; 112 controles permanecem pendentes.


### Continuidade — CT-ID-003, separação de identidades, 07/12/2026 05:37 UTC

- **Cenário:** mesma identidade de e-mail existe como cliente externo do Portal e colaborador interno ADMIN em tenant separado.
- **Resultados:** Playwright autenticou pelo Portal; token opaco Portal recebeu 403 em `/v1/clientes/{id}`; JWT interno recebeu 401 em `/v1/portal/sessao`; JWT interno recebeu 200 no cadastro do tenant autorizado. Resposta da sessão Portal segue sem credencial.
- **Validação:** PostgreSQL 16.16/Testcontainers, Flyway V390; teste Playwright integrado passou 1/1, 0 falhas/erros, teste 56,01 s, Maven 62 s. `npm run typecheck`, `node --check` e `git diff --check` passaram antes da execução.
- **Matriz/evidência:** CT-ID-003 `APROVADO`, evidência `evidencias/l1-ct-id-003-separacao-identidades.md`. Total: **59/170 APROVADOS, 111 PENDENTES, 0 REPROVADOS**.
- **Próxima pendência:** CT-ID-010 — consumo concorrente de convite ocorre uma única vez; controles de concorrência de consumo, e-mail sem convite, duplicidade e expiração permanecem independentes.
- **Ambientes:** somente Testcontainers efêmero; DEV persistente, HML e PRD não foram usados.
- **Parecer:** NO-GO integral; 111 controles permanecem pendentes.


### Continuidade — CT-ID-010, consumo concorrente, 07/12/2026 05:39 UTC

- **Teste:** duas chamadas HTTP reais aceitaram em paralelo o mesmo convite com a mesma sessão. Resultado: um HTTP 204 e um 409/410. PostgreSQL registrou convite `CONSUMIDO`, vínculo `ATIVO` e versão 1, uma auditoria de aceite e uma conta única.
- **Validação:** PostgreSQL 16.16 efêmero/Testcontainers, Flyway V390; 1/1 teste passou, teste 42,40 s e Maven 51,455 s.
- **Matriz/evidência:** CT-ID-010 `APROVADO` com resultado independente em `evidencias/l1-ct-id-010-concorrencia-convite.md`. Total **60/170 APROVADOS, 110 PENDENTES, 0 REPROVADOS**.
- **Próxima pendência:** CT-ID-012 — e-mail coincidente sem convite não cria nem ativa vínculo; seguir para concorrência de emissão/conta e os controles restantes.
- **Ambientes:** somente PostgreSQL efêmero; DEV persistente, HML e PRD não foram usados.
- **Parecer:** NO-GO integral; 110 controles permanecem pendentes.


### Continuidade — CT-ID-012, e-mail sem convite, 07/12/2026 05:48 UTC

- **Correção encontrada no reteste:** o fluxo de troca de conta permitia preencher o formulário enquanto o logout aguardava e depois limpava os campos, suprimindo o próximo login. A tela agora limpa antes da chamada, bloqueia campos durante o envio e trata falha HTTP; o Playwright sincroniza pelo estado vazio/habilitado. Duas execuções confirmaram a mesma causa; após a correção, o reteste passou.
- **Validação:** conta Portal ativa e cliente interno usaram o mesmo e-mail sem convite nem vínculo. Playwright real autenticou, recebeu HTTP 200 e `[]` em `/api/portal/oficinas`, mostrou “não possui uma oficina com acesso ativo”, e PostgreSQL confirmou zero vínculos. Testcontainers PostgreSQL 16.16, Flyway V390; 1/1 passou, teste 56,431 s. `npm run typecheck`, `node --check` e `git diff --check` passaram.
- **Evidência/matriz:** CT-ID-012 `APROVADO`, `evidencias/l1-ct-id-012-email-sem-convite.md`, captura `evidencias/ui/portal-sem-convite-real.png`. Total **61/170 APROVADOS, 109 PENDENTES, 0 REPROVADOS**.
- **Próximo controle:** CT-ID-013 — dois convites simultâneos não duplicam conta. Homologação integral do Portal permanece NO-GO.
- **Ambientes:** somente PostgreSQL efêmero/Testcontainers; DEV persistente, HML e PRD não foram usados.

### Continuidade — CT-ID-013, ativação concorrente, 07/12/2026 05:55 UTC

- **Cenário:** dois convites independentes, de empresas diferentes, para o mesmo e-mail foram abertos em contextos isolados de navegador e enviados simultaneamente pela rota BFF real.
- **Resultado:** uma ativação HTTP 200 e outra 409; sessão da vencedora retornou 200 e a da tentativa rejeitada 401. PostgreSQL confirmou uma conta, uma auditoria `CONTA_ATIVADA`, estados de convite `CONSUMIDO`/`EMITIDO` e vínculos `ATIVO`/`PENDENTE_ACEITE`.
- **Validação:** Testcontainers PostgreSQL 16.16, Flyway V390; Playwright integrado 1/1 passou, teste 54,693 s, Maven 58,188 s. `npm run typecheck`, `node --check` e `git diff --check` passaram. A primeira tentativa falhou só na expectativa de texto: o BFF retorna erro neutro; a asserção foi alinhada ao contrato e o reteste passou.
- **Evidência/matriz:** CT-ID-013 `APROVADO`, `evidencias/l1-ct-id-013-ativacao-concorrente.md`, capturas `evidencias/ui/portal-ativacao-concorrente-a.png` e `...-b.png`. Total **62/170 APROVADOS, 108 PENDENTES, 0 REPROVADOS**.
- **Próxima pendência:** CT-ID-018 — recuperação de conta existente e inexistente retorna resposta neutra. Homologação integral do Portal permanece NO-GO.
- **Ambientes:** somente PostgreSQL efêmero/Testcontainers; DEV persistente, HML e PRD não foram usados.

### Continuidade — CT-ID-018 a CT-ID-021, recuperação de conta, 07/12/2026 06:16 UTC

- **Implementação:** solicitação de recuperação Portal com resposta neutra, rate limit por identidade/IP, token de uso único por 30 minutos (hash no banco) e outbox cifrado. A tela de redefinição remove o token do fragmento, atualiza a senha, registra auditoria e revoga sessões existentes.
- **Correção:** o reteste encontrou que a tela não atualizava o token quando o fragmento mudava sem mudança de rota. Agora observa `hashchange`; Playwright confirma o conteúdo do token enviado.
- **Validação:** e-mail existente e inexistente receberam mesmo HTTP 202/mensagem; só a conta ativa criou token/outbox. Token vencido, consumido e de finalidade `ALTERACAO_EMAIL` receberam 410. Reset válido retornou 204, revogou sessão antiga (401) e permitiu novo login. PostgreSQL 16.16/Testcontainers, Flyway V390; Playwright 1/1, teste 60,932 s, Maven ~64 s. Um teste direto adicional validou o endpoint no backend.
- **Evidência/matriz:** CT-ID-018 a CT-ID-021 `APROVADO`, individualmente, em `evidencias/l1-ct-id-018-021-recuperacao.md`. Total **66/170 APROVADOS, 104 PENDENTES, 0 REPROVADOS**.
- **Integração de e-mail:** nenhum SMTP foi acionado. O evento fica cifrado e pendente no outbox; o despacho e sua falha/retry continuam controles próprios `CT-NOT`.
- **Próxima pendência:** CT-ID-022 — ação sensível exige reautenticação. Homologação integral do Portal permanece NO-GO.
- **Ambientes:** somente PostgreSQL efêmero/Testcontainers; DEV persistente, HML e PRD não foram usados.

### Continuidade — CT-ID-022 a CT-ID-026, alteração de e-mail, 07/12/2026 06:42 UTC

- **Base:** `32fe316c`, branch `neritech/master`; alterações de outros módulos permaneceram fora do staging.
- **Implementação:** Minha conta permite solicitar troca de e-mail após senha atual; link de confirmação tem token de uso único, atualiza e verifica endereço, respeita o índice único sob concorrência, revoga sessões e mantém vínculos de oficina. BFF valida origem; token permanece no fragmento até ser removido pelo browser.
- **Testes API/DB:** `PortalAlteracaoEmailIntegrationTest`, 2/2 aprovados, PostgreSQL 16/Testcontainers, Flyway V390; classe 40,36 s, Maven 47,906 s. Sem sessão recebeu 401; senha incorreta 403 sem token; confirmação válida 204; replay 410; destinos concorrentes produziram 204/409 e uma conta única.
- **Playwright:** fluxo integrado real aprovado 1/1; teste 65,86 s, Maven 72 s, incluindo build isolado Next. Cobriu autenticação, senha incorreta/correta, formulário Minha conta, fragmento/token, revogação de sessão, novo login e preservação do vínculo da oficina. Capturas em `evidencias/ui/portal-alteracao-email-reautenticacao.png` e `portal-alteracao-email-confirmada.png`. `npm run typecheck`, `node --check` e `git diff --check` passaram.
- **Correção de teste:** uma execução falhou por seletor Playwright ambíguo com o anúncio acessível do Next; seletor foi limitado ao alerta do formulário e os retestes passaram. Não foi defeito funcional.
- **Matriz/evidência:** CT-ID-022, -023, -024 e -026 `APROVADO`; CT-ID-025 permanece `PENDENTE`: sessões foram revogadas e aviso cifrado foi enfileirado para o endereço anterior, mas o dispatcher de e-mail não existe neste escopo; não se alegou entrega nem se enviou SMTP. Evidência `evidencias/l1-ct-id-022-026-alteracao-email.md`. Total: **70/170 APROVADOS, 100 PENDENTES, 0 REPROVADOS**.
- **Aplicabilidade:** para este lote, seções aplicáveis e não aplicáveis com justificativa individual constam na evidência do lote; nenhuma atividade de oficina, relatórios ou módulos SaaS foi incluída.
- **Ambientes:** somente Testcontainers/PostgreSQL efêmero; DEV persistente, HML e PRD não foram usados. Nenhuma migration foi necessária.
- **Próximo controle executável:** CT-ID-028 — expiração absoluta e por inatividade da sessão. O Portal permanece NO-GO integral.

### Continuidade — CT-ID-028, expiração de sessão, 07/12/2026 06:49 UTC

- **Base:** commit publicado `02e69caa`, branch `neritech/master`.
- **Validação:** teste de integração direcionado 1/1 aprovou HTTP 401 para sessão inativa por 301 s apesar do prazo absoluto futuro, e para sessão com atividade recente após o prazo absoluto vencer. PostgreSQL 16/Testcontainers, Flyway V390; teste 36,17 s, Maven 40,782 s. Nenhum limite foi aguardado em tempo real.
- **Correção de fixture:** timestamps iniciais violaram a constraint de integridade entre criação e último acesso; a fixture foi ajustada para datas válidas e o reteste passou. Sem defeito de produção identificado.
- **Matriz/evidência:** CT-ID-028 `APROVADO`, evidência `evidencias/l1-ct-id-028-expiracao-sessao.md`. Total: **71/170 APROVADOS, 99 PENDENTES, 0 REPROVADOS**.
- **Aplicabilidade:** resumo das seções aplicáveis/não aplicáveis e justificativas consta na evidência deste controle; validação limitada ao backend e banco que compõem a camada API + DB registrada na matriz.
- **Próximo controle executável:** CT-ID-030 — credencial de outro aplicativo é negada; CT-ID-029 já está aprovado e será mantido sem repetição. O Portal permanece NO-GO integral.

### Continuidade — CT-ID-030, isolamento entre aplicativos, 07/12/2026 06:50 UTC

- **Base:** commit publicado `d4e91ef8`, branch `neritech/master`.
- **Validação reaproveitada:** CT-ID-003 já comprovou no backend real, banco e Playwright: sessão Portal recebeu 403 na API interna; JWT interno recebeu 401 no Portal e manteve 200 em seu próprio tenant. O filtro de sessão Portal não mudou desde aquela execução; a única mudança posterior de configuração expôs o endpoint de confirmação de e-mail e não afeta esses caminhos.
- **Matriz/evidência:** CT-ID-030 `APROVADO`, sem repetir teste válido; evidência `evidencias/l1-ct-id-003-separacao-identidades.md`. Total: **72/170 APROVADOS, 98 PENDENTES, 0 REPROVADOS**.
- **Aplicabilidade:** apenas autenticação de API, segurança e reuso de evidência foram necessários; critérios visuais, automotivos e de exportação não se aplicam a isolamento entre credenciais.
- **Próximo controle:** CT-ISO-002 — negar detalhe de veículo de outro cliente na mesma empresa. O Portal permanece NO-GO integral.

### Continuidade — aplicabilidade CT-ISO-002/003, veículo sem detalhe, 07/12/2026 06:51 UTC

- **Base:** commit publicado `b56f9c30`, branch `neritech/master`.
- **Análise:** `PortalVeiculoController` tem somente `GET /v1/portal/veiculos`; BFF e tela exibem apenas a lista paginada de resumos, sem rota, link ou ação para detalhe. O repositório não contém requisito aprovado para criar detalhe do veículo.
- **Matriz/evidência:** CT-ISO-002 e CT-ISO-003 mudaram para `NÃO APLICÁVEL`, individualmente, com motivo no addendum `evidencias/l2-vinculo-veiculos.md`. Não foi criado endpoint ou teste artificial. CT-ISO-001/004/005 permanecem aprovados.
- **Totais:** **72/168 critérios aplicáveis APROVADOS; 96 PENDENTES; 2 NÃO APLICÁVEIS** (170 controles canônicos). O Portal permanece NO-GO integral.
- **Aplicabilidade:** seções 05–07, 15, 17, 19–23, 37–42 foram usadas para inventário de rota, rastreabilidade, escopo, isolamento, segurança e documentação; seções de detalhe visual/fluxo ficam fora por não haver recurso de detalhe.
- **Próximo controle executável:** CT-ISO-006 — troca de oficina limpa os dados visíveis na UI.

### Continuidade — CT-ISO-006, troca de oficina limpa dados da UI, 07/12/2026 07:06 UTC

- **Base:** commit publicado `7d7e1958`, branch `neritech/master`.
- **Validação:** Playwright real autenticou uma conta com duas oficinas, selecionou A, reteve a resposta de seleção B e confirmou que a área principal, o título e o veículo A foram removidos do DOM durante a transição. Depois da resposta, somente o veículo da oficina B foi exibido. BFF retornou HTTP 200 com total 1 e a placa B; PostgreSQL confirmou os dois veículos sob suas respectivas empresas e clientes.
- **Teste:** `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1/1 passou; PostgreSQL 16/Testcontainers, Flyway V390; teste 70,35 s, Maven 1 min 14 s, Spring 29,03 s, migrations 2,95 s. `node --check`, `git diff --check` e `npm run typecheck` passaram.
- **Capturas:** `evidencias/ui/portal-troca-oficina-contexto-limpo.png` e `evidencias/ui/portal-troca-oficina-oficina-b.png`; detalhes em `evidencias/l2-ct-iso-006-troca-oficina.md`.
- **Matriz:** CT-ISO-006 `APROVADO`; total **73/168 aplicáveis aprovados, 95 pendentes, 2 não aplicáveis, 0 reprovados e 0 bloqueados** (170 controles canônicos). Sem mudança em código de produção. O Portal permanece NO-GO integral.
- **Tentativas:** duas execuções iniciais falharam por fixture duplicada e seletor de texto exato incompatível com o DOM; ambas foram corrigidas e o terceiro reteste passou. Não houve defeito de produto.
- **Escopo/aplicabilidade:** seções 01–07, 12, 14, 17–27, 30, 32 e 36–42 aplicáveis; demais seções justificadas como não aplicáveis na evidência do controle. Apenas PostgreSQL efêmero de DEV/testes foi usado.
- **Próximo controle executável:** CT-ISO-007 — abas concorrentes não misturam contextos.

### Continuidade — CT-ISO-008, dados de proprietário anterior, 07/12/2026 07:19 UTC

- **Base:** CT-ISO-007 publicado em `b01fd5e5`, branch `neritech/master`.
- **Análise:** o modelo contém `historico_proprietarios_veiculos` e o Portal lista veículos atuais. O resumo Portal consulta somente a empresa e o cliente do vínculo atual e não lê os campos de proprietário anterior.
- **Validação:** fixture PostgreSQL válida vinculou veículo `PW12345` a cliente atual e registrou transferência desde cliente anterior com nome/e-mail marcadores. API Portal autenticada retornou HTTP 200 com o resumo atual, sem nome/e-mail, IDs de proprietário ou campos de histórico; UI também não mostrou os marcadores. Consulta posterior confirmou persistência da transferência e os dois clientes corretos.
- **Teste:** `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1/1 passou; PostgreSQL 16/Testcontainers, Flyway V390; teste 81,77 s, Maven 1 min 29 s, Spring 28,75 s, migrations 3,09 s. `node --check` e `git diff --check` passaram.
- **Captura/evidência:** `evidencias/ui/portal-proprietario-anterior-nao-exposto.png` e `evidencias/l2-ct-iso-008-proprietario-anterior.md`.
- **Matriz:** CT-ISO-008 `APROVADO`; total **75/168 aplicáveis aprovados, 93 pendentes, 2 não aplicáveis, 0 reprovados e 0 bloqueados** (170 controles canônicos). Sem alteração de código de produção. Portal permanece NO-GO integral.
- **Aplicabilidade:** seções 01–07, 12, 14, 17–23, 25–27, 30, 32 e 36–42; justificativas das seções não aplicáveis estão no relatório do controle. PostgreSQL Testcontainers foi o único banco utilizado.
- **Próximo controle executável:** CT-ISO-009 — negar arquivo alheio ou revogado.

### Continuidade — CT-ISO-009, comprovante de outro vínculo ou revogado negado, 07/12/2026 07:28 UTC

- **Base:** commit publicado `024b15fa`, branch `neritech/master`.
- **Análise de escopo:** o Portal não oferece arquivo genérico; o download implementado é o PDF de comprovante de decisão de orçamento. Reutilizada a evidência válida de CT-ORC-027 para download autorizado e legibilidade do PDF; endpoints/código de geração não mudaram.
- **Validação:** Playwright autenticado solicitou recibo de A com vínculo ativo B pelo BFF: HTTP 404, JSON, sem PDF ou ID do recibo. Uma nova sessão permaneceu HTTP 200 antes e depois da revogação de A; PostgreSQL confirmou `REVOGADO`; a tentativa de PDF com A recebeu HTTP 403.
- **Teste direcionado:** `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1/1 passou, 0 falhas/erros; PostgreSQL 16/Testcontainers, Flyway 9.22.3 até V390; suíte Maven 80,461 s (comando 1 min 27 s), método 44,233 s, Spring 28,083 s, migrations 3,149 s. `node --check` e `git diff --check` passaram.
- **Tentativas:** primeira execução usou sessão anterior à recuperação de senha e recebeu 401 antes de testar autorização do vínculo; corrigida a fixture para autenticar novamente e confirmar a sessão válida. Segunda execução passou. Nenhum defeito de produção identificado.
- **Evidência:** `evidencias/l2-ct-iso-009-arquivo-negado.md`; prova de download autorizado reutilizada de `evidencias/l3-ct-orc-026-027-comprovante.md`.
- **Matriz:** CT-ISO-009 `APROVADO`; total **76/168 aplicáveis aprovados, 92 pendentes, 2 não aplicáveis, 0 reprovados e 0 bloqueados** (170 controles canônicos). Nenhuma alteração de código de produção; Portal permanece NO-GO integral.
- **Aplicabilidade:** seções 01–07, 17–23, 25–27, 34–35 e 36–42 aplicáveis; 08–16, 24 e 28–33 não se aplicam ao controle de autorização de download. A evidência CT-ORC-027 cobre o formato/legibilidade sem repetição do teste.
- **Próximo controle executável:** CT-ISO-010 — negar orçamento de terceiro.

### Continuidade — CT-ISO-010, orçamento de terceiro negado, 07/12/2026 07:36 UTC

- **Base:** CT-ISO-009 publicado em `223d1492`, branch `neritech/master`.
- **Análise/reuso:** CT-ORC-004 já prova isolamento na API direta: orçamento próprio consultável em A, ID de B recebe 404 e cada lista retorna somente sua oficina. O serviço continua restringindo por proposta, empresa e cliente; nenhum código de produção relacionado mudou.
- **Validação E2E/BFF:** Playwright autenticado com os vínculos A e B pediu o orçamento de A pelo BFF usando vínculo B. Recebeu HTTP 404 JSON, sem ID nem item marcador; a mesma sessão já havia consultado o orçamento próprio de A.
- **Teste direcionado:** `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1/1 passou, 0 falhas/erros; PostgreSQL 16/Testcontainers, Flyway 9.22.3 até V390; suíte Maven 82,813 s (comando 1 min 27 s), método 47,501 s, Spring 28,169 s, migrations 3,023 s. `node --check` e `git diff --check` passaram.
- **Evidência:** `evidencias/l2-ct-iso-010-orcamento-terceiro-negado.md`; API direta reutilizada de `evidencias/l3-ct-orc-001-004-listagem.md`.
- **Matriz:** CT-ISO-010 `APROVADO`; total **77/168 aplicáveis aprovados, 91 pendentes, 2 não aplicáveis, 0 reprovados e 0 bloqueados** (170 controles canônicos). Sem alteração de código de produção; Portal permanece NO-GO integral.
- **Aplicabilidade:** seções 01–07, 17–23, 25–27 e 36–42 aplicáveis; 08–16, 24 e 28–35 não se aplicam à autorização de detalhe. O teste anterior de API segue válido, sem alteração de serviço.
- **Próximo controle executável:** CT-ISO-011 — observações e custos internos ausentes.

### Continuidade — CT-ISO-011, observações e custos internos ausentes, 07/12/2026 07:46 UTC

- **Base:** CT-ISO-010 publicado em `bb795b04`, branch `neritech/master`.
- **Fixture/regra:** banco efêmero persistiu serviço de catálogo com custo `37.41` e instrução interna marcadora; o orçamento publicado preservou preço de venda `62.00`. Nenhuma alteração de código de produção foi necessária.
- **Validação:** API direta e BFF autenticados retornaram detalhe HTTP 200 sem custo, instruções ou chaves internas; Playwright confirmou que a UI não contém o marcador ou o custo formatado. PostgreSQL confirmou os valores internos existentes. Captura `evidencias/ui/portal-custos-observacoes-internas-nao-expostos.png` mostra apenas os preços públicos.
- **Teste direcionado:** `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1/1 passou, 0 falhas/erros; PostgreSQL 16/Testcontainers, Flyway 9.22.3 até V390; suíte Maven 89,191 s (comando 1 min 33 s), método 53,857 s, Spring 27,521 s, migrations 3,129 s. `node --check` e `git diff --check` passaram.
- **Tentativas:** primeira execução falhou somente porque o novo segundo item tornou ambíguo o seletor de decisão; o teste passou a selecionar explicitamente cada um dos dois itens. Segundo reteste aprovado, sem defeito de produto.
- **Evidência:** `evidencias/l2-ct-iso-011-observacoes-custos-internos.md` e a captura dedicada.
- **Matriz:** CT-ISO-011 `APROVADO`; total **78/168 aplicáveis aprovados, 90 pendentes, 2 não aplicáveis, 0 reprovados e 0 bloqueados** (170 controles canônicos). Portal permanece NO-GO integral.
- **Aplicabilidade:** seções 01–07, 17–23, 25–27, 30, 32 e 36–42 aplicáveis; 08–16, 24, 28–29, 31 e 33–35 não se aplicam à validação de exposição de dados internos em orçamento.
- **Próximo controle executável:** CT-ISO-012 — decisão sem autorização negada.

### Continuidade — CT-ISO-012, decisão sem autorização negada, 07/12/2026 07:51 UTC

- **Base:** CT-ISO-011 publicado em `949981f4`, branch `neritech/master`.
- **Validação:** API direta e BFF receberam payload válido com vínculo, mas sem sessão, e responderam HTTP 401. PostgreSQL confirmou zero decisões, itens ainda `PENDENTE` e proposta `ENVIADO`. Depois da autenticação pelo Portal real, uma única decisão válida persistiu e os dois itens foram aprovados.
- **Teste direcionado:** `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1/1 passou, 0 falhas/erros; PostgreSQL 16/Testcontainers, Flyway 9.22.3 até V390; suíte Maven 79,042 s (comando 1 min 26 s), método 43,889 s, Spring 28,425 s, migrations 2,925 s. `node --check` e `git diff --check` passaram.
- **Evidência:** `evidencias/l2-ct-iso-012-decisao-sem-autorizacao.md`.
- **Matriz:** CT-ISO-012 `APROVADO`; total **79/168 aplicáveis aprovados, 89 pendentes, 2 não aplicáveis, 0 reprovados e 0 bloqueados** (170 controles canônicos). Sem alteração de código de produção; Portal permanece NO-GO integral.
- **Aplicabilidade:** seções 01–07, 17–23, 25–27 e 36–42 aplicáveis; 08–16, 24 e 28–35 não se aplicam à autorização da mutação.
- **Próximo controle executável:** CT-SEC-001 — limites de tentativas efetivos.

### Continuidade — CT-ISO-007, isolamento de contexto entre abas, 07/12/2026 07:10 UTC

- **Base:** CT-ISO-006 publicado em `5c501cd8`, branch `neritech/master`.
- **Validação:** Playwright real usou duas abas no mesmo browser context autenticado. A aba A manteve vínculo A e `PW12345`; a aba B alternou para B. Enquanto a resposta de seleção B estava retida, a aba A continuou intacta. Depois da resposta, A permaneceu isolada e B exibiu somente `PWB5`; `sessionStorage` manteve A e B separados.
- **Teste:** `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1/1 passou; PostgreSQL 16/Testcontainers, Flyway V390; teste 81,26 s, Maven 1 min 28 s, Spring 25,91 s, migrations 2,62 s. `node --check` e `git diff --check` passaram.
- **Capturas:** `evidencias/ui/portal-abas-concorrentes-oficina-a.png` e `evidencias/ui/portal-abas-concorrentes-oficina-b.png`; relatório `evidencias/l2-ct-iso-007-abas-concorrentes.md`.
- **Matriz:** CT-ISO-007 `APROVADO`; total **74/168 critérios aplicáveis aprovados, 94 pendentes, 2 não aplicáveis, 0 reprovados e 0 bloqueados** (170 controles canônicos). Sem alteração de código de produção; Portal permanece NO-GO integral.
- **Escopo/aplicabilidade:** seções 01–07, 12, 14, 17–27, 30, 32 e 36–42 aplicáveis; demais justificadas na evidência do controle. Apenas PostgreSQL efêmero de DEV/testes foi usado.
- **Próximo controle executável:** CT-ISO-008 — dados do proprietário anterior não expostos.

### Continuidade — CT-SEC-001, limites de tentativas efetivos, 07/12/2026 08:06 UTC

- **Base:** retomada do commit publicado `2b1cb2b0`, branch `neritech/master`.
- **Regra e correção:** login bloqueia novas tentativas após cinco falhas em 15 minutos; senha correta durante o bloqueio também não cria sessão. A recuperação, configurada para três emissões por janela, antes recusava a própria terceira solicitação. Ajustada a fronteira para permitir as três emissões e bloquear solicitações seguintes.
- **Validação:** Playwright no Portal real confirmou cinco respostas BFF 401, tentativas seguintes 429, mensagem visível, ausência de cookie/sessão. Quatro pedidos de recuperação retornaram 202 neutro; PostgreSQL confirmou três tokens/outbox, quatro contagens e bloqueio para HMACs de e-mail e IP.
- **Teste direcionado:** `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1/1 passou; PostgreSQL 16/Testcontainers, Flyway até V390; Maven 88 s, suíte 82,299 s, método 47,017 s, Spring 27,79 s, migrations 2,923 s. `node --check` e `git diff --check` passaram.
- **Evidência:** `evidencias/l2-ct-sec-001-limites-tentativas.md` e `evidencias/ui/portal-login-rate-limit.png`.
- **Matriz:** CT-SEC-001 `APROVADO`; total **80/168 aplicáveis aprovados, 88 pendentes, 2 não aplicáveis, 0 reprovados e 0 bloqueados** (170 controles canônicos). Portal permanece NO-GO integral.
- **Aplicabilidade:** seções 01–07, 17–23, 25–27 e 36–42 aplicáveis; 08–16, 24 e 28–35 não se aplicam aos limites de autenticação e recuperação.
- **Próximo controle executável:** CT-SEC-002 — respostas neutras.

### Continuidade — CT-SEC-002, respostas neutras, 07/12/2026 08:18 UTC

- **Base:** CT-SEC-001 publicado em `aded6698`, branch `neritech/master`.
- **Validação:** Playwright comparou e-mail existente/inexistente. Login retornou HTTP 401 com JSON e mensagem de UI idênticos, sem cookie; recuperação retornou HTTP 202 com JSON e mensagem de UI idênticos. PostgreSQL confirmou tentativas de ambos, sem sessão; somente a conta existente gerou token e outbox.
- **Teste direcionado (reteste final após asserção de sessão no banco):** `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1/1 passou; PostgreSQL 16/Testcontainers, Flyway V390; Maven 96 s, suíte 89,243 s, método 53,178 s, Spring 28,937 s, migrations 3,083 s. Os dois smoke scripts passaram `node --check`; `git diff --check` passou.
- **Evidência:** `evidencias/l2-ct-sec-002-respostas-neutras.md` e `evidencias/ui/portal-login-resposta-neutra.png`; evidência anterior CT-ID-018 foi reutilizada e revalidada após a alteração do limitador.
- **Matriz:** CT-SEC-002 `APROVADO`; total **81/168 aplicáveis aprovados, 87 pendentes, 2 não aplicáveis, 0 reprovados e 0 bloqueados** (170 controles canônicos). Portal permanece NO-GO integral.
- **Aplicabilidade:** seções 01–07, 17–23, 25–27, 29, 34 e 36–42 aplicáveis; 08–16, 24, 28, 30–33 e 35 não se aplicam à neutralidade de respostas.
- **Próximo controle executável:** CT-SEC-003 — mutações sem origem/CSRF válido negadas.

### Continuidade — CT-SEC-003, proteção CSRF nas rotas BFF, 07/12/2026 08:34 UTC

- **Base:** CT-SEC-002 publicado em `5b2101c6`, branch `neritech/master`.
- **Validação:** Playwright autenticado enviou Origin atacante e Fetch Metadata cross-site sem Origin/Referer às 14 rotas POST BFF. As 28 respostas foram HTTP 403; o cookie e sessão same-origin permaneceram válidos. PostgreSQL confirmou contagens/estados inalterados em contas, tokens, outbox, vínculos, e-mail, recuperação e decisão de orçamento.
- **Teste direcionado:** `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1/1 passou; PostgreSQL 16/Testcontainers, Flyway V390; Maven 120 s, suíte 113,376 s, método 77,704 s, Spring 29,406 s, migrations 2,884 s. `node --check` e `git diff --check` passaram.
- **Tentativa:** execução inicial parou na fixture por consulta a coluna `numero_revisao` inexistente em `propostas_orcamento`; substituída pela revisão 1 conhecida. O erro ocorreu antes de executar o teste CSRF. Reteste final passou sem nova correção.
- **Evidência:** `evidencias/l2-ct-sec-003-csrf-bff.md`.
- **Matriz:** CT-SEC-003 `APROVADO`; total **82/168 aplicáveis aprovados, 86 pendentes, 2 não aplicáveis, 0 reprovados e 0 bloqueados** (170 controles canônicos). Portal permanece NO-GO integral.
- **Aplicabilidade:** seções 01–07, 17–23, 25–27 e 36–42 aplicáveis; 08–16, 24 e 28–35 não se aplicam à validação de origem das operações Portal.
- **Próximo controle executável:** CT-SEC-006 — proxy HML preserva controles.

### Continuidade — CT-SEC-006, proxy HML, bloqueio de infraestrutura, 07/12/2026 08:34 UTC

- **Base:** CT-SEC-003 publicado em `dff32bc7`, branch `neritech/master`.
- **Verificação segura:** `next.config.ts` não declara proxy/rewrite HML; `.env.example` documenta backend localhost de desenvolvimento e o BFF exige HTTPS fora de localhost. Não há endpoint ou configuração HML verificável neste workspace.
- **Bloqueio:** o controle depende de runtime HML, enquanto esta retomada está autorizada somente em DEV e veda acesso/alteração de HML/PRD. Nenhuma chamada a HML/PRD foi feita. Evidência parcial de DEV não foi promovida a aprovação.
- **Status da matriz:** CT-SEC-006 `BLOQUEADO`; total **82/168 aplicáveis aprovados, 85 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles). Portal permanece NO-GO integral.
- **Próximo controle independente:** CT-QA-001 — migrations em banco limpo, executável com PostgreSQL Testcontainers.

### Continuidade — CT-QA-001, migrations em banco limpo, 07/12/2026 08:35 UTC

- **Base:** CT-SEC-006 bloqueado e publicado em `f5a2663b`, branch `neritech/master`.
- **Validação:** evidência da execução CT-SEC-003 reutilizada; não houve alteração de migrations. PostgreSQL 16.16/Testcontainers iniciou em `<< Empty Schema >>`; Flyway 9.22.3 validou 35 migrations e aplicou todas até V390. Spring inicializou e o teste integrado passou 1/1.
- **Medição:** migrations 2,884 s; Spring 29,406 s; método 77,704 s; suíte 113,376 s; comando Maven 120 s.
- **Evidência:** `evidencias/l2-ct-qa-001-migrations-limpo.md`.
- **Matriz:** CT-QA-001 `APROVADO`; total **83/168 aplicáveis aprovados, 84 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles canônicos). Portal permanece NO-GO integral.
- **Aplicabilidade:** seções 01–07, 19–23, 25–27 e 36–42 aplicáveis; 08–18, 24 e 28–35 não se aplicam à reconstrução limpa do schema.
- **Próximo controle executável:** CT-QA-002 — upgrade sintético.

### Continuidade — CT-QA-002, upgrade sintético V389→V390, 07/12/2026 08:47 UTC

- **Base:** CT-QA-001 publicado em `4e765846`, branch `neritech/master`.
- **Análise/escopo:** o V390 cria recibos públicos legados para orçamentos aprovados/rejeitados e consolida resultados pelos itens. Teste isolado de migration é suficiente para este critério; sem necessidade de inicializar Spring, frontend ou autenticação.
- **Validação:** PostgreSQL 16.16/Testcontainers foi migrado até V389, recebeu fixtures fictícias e aplicou V390. Criou três respostas públicas únicas com resultados `APROVADO`, `REJEITADO` e `PARCIALMENTE_APROVADO`; nenhuma para proposta `ENVIADO` ou `RASCUNHO`. Payload, IDs de itens, motivos, autor, documento e IP foram conferidos. Status, revisão e respostas dos itens de origem permaneceram iguais.
- **Teste direcionado final:** `bash scripts/dev/test-backend.sh '-Dtest=PortalMigrationUpgradeTest'` — 1/1 passou, 0 falhas/erros/ignorados; 35 migrations validadas, 34 aplicadas até V389 em 2,928 s e V390 em 0,017 s; teste 10,91 s, Maven 15,998 s.
- **Tentativa de fixture:** a primeira execução falhou na asserção da versão porque `max(version)` comparava texto e retornava 9. Corrigida para ler a versão mais recentemente instalada; reteste integral passou. Foi erro de consulta do teste, sem defeito da migration/produto.
- **Evidência:** `evidencias/l2-ct-qa-002-upgrade-sintetico.md`.
- **Matriz:** CT-QA-002 `APROVADO`; total **84/168 aplicáveis aprovados, 83 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles canônicos). Portal permanece NO-GO integral.
- **Aplicabilidade:** seções 01–07, 21 e 37–42 aplicáveis; 08–20 e 22–36 não se aplicam ao upgrade da migration. A seção 39 foi usada para o reteste corretivo da asserção; sem regressão ampla, pois só mudou a fixture do novo teste.
- **Próximo controle executável:** CT-QA-003 — FK cruzada rejeitada.

### Continuidade — CT-QA-003, FK composta revisão/proposta, 07/12/2026 08:51 UTC

- **Base:** CT-QA-002 publicado em `fe26d7a0`, branch `neritech/master`.
- **Análise/escopo:** a FK `fk_propostas_orcamento_resposta_publica_revisao` vincula o par `(revisao_id, proposta_id)`. O controle testa essa restrição relacional diretamente; não exige inicializar Spring nem expandir para outros vínculos de tela.
- **Validação:** PostgreSQL 16.16/Testcontainers migrou até V390. A inserção do par válido foi aceita; combinar revisão da proposta A com proposta B recebeu SQLSTATE 23503 e identificou a FK composta. A consulta final confirmou uma linha válida e nenhuma linha cruzada.
- **Teste direcionado:** `bash scripts/dev/test-backend.sh '-Dtest=PortalForeignKeyIntegrityTest'` — 1/1 passou; 35 migrations validadas/aplicadas em 3,068 s, teste 10,63 s, Maven 15,354 s.
- **Evidência:** `evidencias/l2-ct-qa-003-fk-cruzada.md`.
- **Matriz:** CT-QA-003 `APROVADO`; total **85/168 aplicáveis aprovados, 82 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles canônicos). Portal permanece NO-GO integral.
- **Aplicabilidade:** seções 01–07, 21 e 37–42 aplicáveis; 08–20 e 22–36 não se aplicam à constraint composta isolada.
- **Próximo controle executável:** CT-QA-004 — unicidade concorrente.

### Continuidade — CT-QA-004, unicidade concorrente, reteste direcionado, 07/12/2026 08:55 UTC

- **Base:** CT-QA-003 publicado em `49e86d6e`, branch `neritech/master`.
- **Análise:** a evidência anterior CT-ORC-023/024 cobre as corridas Portal/Portal e Portal/link legado. Helpers de autenticação do teste mudaram posteriormente, então retestei somente os dois métodos de concorrência.
- **Validação:** PostgreSQL 16.16/Testcontainers e Flyway V390; uma decisão/recibo persistiu em cada corrida. Portal/Portal resultou em 200/409; Portal/link legado, 200 e 400/409; estado final e detalhe ficaram consistentes.
- **Teste direcionado:** `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=false '-Dtest=PortalConviteIntegrationTest#decisoesPortalConcorrentesGeramUmaDecisaoPersistida+corridaEntrePortalELegadoPersisteUmaUnicaDecisaoEficaz'` — 2/2 passou; classe 39,28 s, Spring 28,959 s, migrations 3,536 s, Maven 43,275 s.
- **Evidência:** `evidencias/l2-ct-qa-004-unicidade-concorrente.md` e evidência anterior `evidencias/l3-ct-orc-023-024-concorrencia.md`.
- **Matriz:** CT-QA-004 `APROVADO`; total **86/168 aplicáveis aprovados, 81 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles canônicos). Portal permanece NO-GO integral.
- **Aplicabilidade:** seções 01–07, 18, 20–21 e 37–42 aplicáveis; 08–17, 19 e 22–36 não se aplicam à unicidade de decisões concorrentes.
- **Próximo controle executável:** CT-QA-005 — regressão SaaS/Backoffice.

### Continuidade — CT-QA-005, fronteira de identidade Portal/SaaS/Backoffice, 07/12/2026 09:01 UTC

- **Base:** CT-QA-004 publicado em `fea546c5`, branch `neritech/master`.
- **Análise/escopo:** o rótulo amplo da matriz foi refinado a um critério verificável de autenticação cruzada, login SaaS, isolamento de tenant e finalidade de token Backoffice. Não foi executada uma regressão geral de módulos fora do escopo do Portal.
- **Validação atual:** PostgreSQL 16.16/Testcontainers, Spring/Flyway V390; `AuthenticationFlowIntegrationTest` 3/3 e `BackofficeTokenServiceTest` 2/2 passaram. O teste SaaS confirmou login e negou troca de empresa pelo cabeçalho; Backoffice manteve token `BACKOFFICE` e rejeitou JWT SaaS.
- **Evidência Portal↔SaaS reutilizada:** execução Playwright `dff32bc7` com as três assertions cruzadas 403/401/200. Nenhum código de produção Portal/SaaS/Backoffice nessas superfícies mudou desde essa execução; não repeti o E2E.
- **Comando atual:** `bash scripts/dev/test-backend.sh '-Dtest=AuthenticationFlowIntegrationTest,BackofficeTokenServiceTest'` — 5/5 passaram; migrations 3,040 s, Spring 27,468 s, classe integrada 37,86 s, unitários 0,353 s, Maven 41,975 s.
- **Evidência:** `evidencias/l2-ct-qa-005-fronteira-identidade.md`, CT-ID-003 e CT-SEC-003.
- **Matriz:** CT-QA-005 `APROVADO` para a fronteira de identidade; total **87/168 aplicáveis aprovados, 80 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles canônicos). A regressão ampla continua sem declaração de conclusão.
- **Aplicabilidade:** seções 01–07, 19–23, 25 e 36–42 aplicáveis; 08–18, 24 e 26–35 não se aplicam a autenticação cruzada e isolamento de tenant.
- **Próximo controle executável:** CT-QA-006 — teclado, zoom e mobile.

### Continuidade — CT-QA-006, teclado e reflow responsivo, 07/12/2026 09:12 UTC

- **Base:** CT-QA-005 publicado em `13841516`, branch `neritech/master`.
- **Critério:** Tab percorre e-mail → senha → mostrar senha → enviar; a senha e o envio mostram foco visível. As rotas `/veiculos` e `/orcamentos` renderizam em 390 px e 640 px CSS sem overflow horizontal. 640 px é equivalente de reflow a 200% sobre 1280 px, não zoom real do browser.
- **Implementação do teste:** smoke Playwright existente passou a afirmar sequência de teclado e foco, medir largura do documento/corpo nas quatro combinações de rota e viewport, aguardar os dados reais antes da captura e salvar evidências mobile/640 px. Nenhum código de produção foi alterado.
- **Validação final:** `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1/1 passou; método 91,07 s, Maven 1m35s, PostgreSQL 16.16/Testcontainers e Flyway até V390. Node `--check` e `git diff --check` passaram.
- **Evidências:** `evidencias/l2-ct-qa-006-acessibilidade-responsivo.md`, `evidencias/ui/portal-qa-006-mobile-390.png` e `evidencias/ui/portal-qa-006-zoom-200-640.png`. As capturas foram inspecionadas e mostram o veículo carregado nos dois tamanhos.
- **Matriz:** CT-QA-006 `APROVADO`; total **88/168 aplicáveis aprovados, 79 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles canônicos). Portal permanece NO-GO integral.
- **Aplicabilidade:** seções 01–07, 27–32 e 36–42 aplicáveis; 08–26 e 33–35 não aplicáveis ao critério restrito de teclado/reflow. A aprovação não representa auditoria WCAG completa nem medição de zoom dos controles do browser.
- **Próximo controle independente:** CT-ID-025 — invalidação do canal anterior após alteração de credenciais.

### Continuidade — CT-ID-025, aviso ao endereço anterior, 07/12/2026 09:25 UTC

- **Base:** CT-QA-006 publicado em `51b68e46`, branch `neritech/master`.
- **Análise:** evidência anterior comprovava somente o evento cifrado no outbox; não havia consumidor que submetesse o alerta ao SMTP. O controle não podia ser aprovado apenas com a linha `PENDENTE`.
- **Implementação:** novo `PortalOutboxDispatcher` processa exclusivamente o alerta de troca de e-mail do Portal; valida tipo e digest do destinatário, reserva com `SKIP LOCKED`, usa `Message-ID` determinístico, marca `ENVIADA` somente após aceite SMTP e limita retentativas. Perfis operacionais; sem remetente configurado, mantém evento pendente. Nenhuma migration ou alteração de configuração HML/PRD foi feita.
- **Validação:** `bash scripts/dev/test-backend.sh '-Dtest=PortalOutboxDispatcherIntegrationTest'` — 1/1 passou; PostgreSQL 16.16/Testcontainers, 35 migrations até V390 (2,953 s), Spring 27,375 s, teste 37,46 s, Maven 43,455 s. E-mail sintético aceito por SMTP falso de loopback; nenhuma mensagem real enviada.
- **Evidência:** `evidencias/l2-ct-id-025-aviso-email-anterior.md`. O primeiro ciclo detectou uma assertion incorreta da fila do teste após leitura; contador corrigido e reteste direcionado passou.
- **Matriz:** CT-ID-025 `APROVADO`; total **89/168 aplicáveis aprovados, 78 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles canônicos). Portal permanece NO-GO integral.
- **Aplicabilidade:** seções 01–07, 09, 11–12, 14–27, 29–30, 34 e 36–42 aplicáveis; 08, 10, 13, 16, 28, 31–33 e 35 não aplicáveis a este controle.
- **Próximo controle independente:** CT-PAT-001 — recepção real exibida.

### Continuidade — CT-PAT-001 a CT-PAT-004, recepção e origem da custódia, 07/12/2026 09:54 UTC

- **Base:** CT-ID-025 publicado em `d2b14081`; branch `neritech/master`. Nenhuma alteração preexistente de outros módulos foi incluída neste lote.
- **Causa e decisão:** `patio_atividades.data_entrada` é uma previsão editável e não comprova chegada física. O Portal agora consulta evento explícito `RECEBIDA`; não houve backfill de registros históricos. Uma OS isolada sem atividade também não prova custódia.
- **Implementação:** migration V391 adiciona unicidade parcial por empresa/atividade para recepção; API interna registra evento de forma transacional/idempotente e exige ADMIN ou `OS_EDITAR`; API/BFF do Portal exige sessão e vínculo ativo, valida empresa/cliente/veículo e limita o retorno ao veículo e instantes confirmados. Tela do Portal lista chegadas confirmadas; Pátio distingue previsão da recepção real.
- **Validação:** CT-PAT-001/002/004, `recepcaoFisicaNaoUsaEntradaPlanejadaEPortalExibeSomenteEventoConfirmado`, 1/1; teste 39,51 s, Maven 46,800 s, Flyway V391 3,002 s. CT-PAT-003, `ordemDeServicoSemAtividadeDePatioNaoCriaRecepcaoNoPortal`, 1/1; teste 37,91 s, Maven 45,137 s, Flyway V391 3,226 s. Ambos usaram PostgreSQL 16.16/Testcontainers e perfil Spring `test`, sem gravação no PostgreSQL DEV ou HML/PRD.
- **Playwright e builds reutilizados:** execução autenticada real registrada no checkpoint anterior: 1/1, método 98,03 s, Maven 1m42s; abriu `/veiculos/{id}` e confirmou a chegada. Captura [`evidencias/ui/portal-patio-recepcao-real.png`](evidencias/ui/portal-patio-recepcao-real.png) inspecionada visualmente nesta retomada. `PortalCliente` typecheck/build e Angular development build passaram após as mudanças correspondentes; não repeti builds sem nova alteração de produção.
- **Evidências:** `evidencias/l3-ct-pat-001-002-004-recepcao-confirmada.md` e `evidencias/l3-ct-pat-003-os-sem-custodia.md`.
- **Matriz:** CT-PAT-001, 002, 003 e 004 `APROVADO`; total **93/168 aplicáveis aprovados, 74 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles canônicos). Portal permanece NO-GO integral.
- **Aplicabilidade:** 01–08, 11–12, 14–27, 29–32 e 36–42 aplicáveis para regras, persistência, autorização/isolamento, UX e testes do lote. 09–10, 13, 28, 33–35 não aplicáveis neste lote: sem formulário/campos/documentos, pesquisa/filtros, critério tipográfico específico, benchmark de carga, integração externa ou relatório/exportação. CT-PAT-003 também não executa ciclo operacional completo (seção 16). As exclusões não se estendem automaticamente aos próximos controles.
- **Git:** implementação, testes e evidências deste lote registrados no commit `e516cbe5` em `neritech/master`; alterações locais de Backoffice, relatórios, OS e artefatos preexistentes permanecem fora do commit.
- **Próximo controle independente:** CT-PAT-005 — diagnóstico exibido somente quando registrado.

### Continuidade — CT-PAT-005, diagnóstico publicado no Portal, 07/12/2026

- **Base/branch:** retomada sobre o checkpoint remoto `a568ffd8`, `neritech/master`; alterações legítimas preexistentes em Backoffice, Relatórios, OS e artefatos foram preservadas e não fazem parte deste lote.
- **Commit de implementação e evidências:** `533aaca82baefd7bb1c7740d8189e1875f6caa6a`.
- **Regra vigente:** consultada a página canônica “Portal do Cliente — jornada externa, contratos e evidência de aprovação”. Diagnóstico só pode ser mostrado quando publicado pela oficina; `aprovado_cliente` ou texto livre da OS não substituem publicação. A resposta deve ser minimizada e restrita ao vínculo ativo.
- **Implementação:** V392 cria estado explícito de publicação e auditoria. Endpoint interno publica/revoga com autorização; edição revoga. Endpoint Portal exige sessão/vínculo, confere empresa/cliente/veículo/OS e retorna DTO allowlist com `no-store`. `/servicos` inclui diagnósticos publicados. A tela interna permite publicar/retirar.
- **Validação:** `diagnosticoSoFicaVisivelAposPublicacaoExplicitaEComProjecaoMinima` passou 1/1 em PostgreSQL 16.16/Testcontainers com Flyway V392; autenticação, perfil sem permissão, ausência de OS, antes/depois da publicação, revogação, edição, auditoria, payload privado e objeto cruzado foram verificados. Playwright autenticado real passou 1/1: diagnóstico publicado visível, nota privada ausente e viewports 390/640 px sem overflow. PortalCliente typecheck e build Angular development passaram. A captura foi revisada visualmente.
- **Evidências:** `evidencias/l3-ct-pat-005-diagnostico-publicado.md` e `evidencias/ui/portal-servicos-diagnostico-publicado.png`.
- **Aplicabilidade:** CT-PAT-005 aprovado com critérios/evidências individuais; seções aplicáveis 01–08, 11–12, 14–27, 30–32 e 36–42; não aplicáveis neste controle 09–10, 13, 28–29 e 33–35, justificadas na evidência.
- **Matriz:** CT-PAT-005 `APROVADO`; **94/168 aplicáveis aprovados, 73 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles). Portal continua **NO-GO integral**.
- **Ambiente:** testes deste lote usaram PostgreSQL efêmero via Testcontainers; nenhuma escrita em DEV persistente, HML ou PRD. Health script de DEV continua impedido por ausência das variáveis `DATABASE_URL_DEV`, `DATABASE_USERNAME_DEV`, `DATABASE_PASSWORD_DEV`, `DATABASE_ALLOWED_HOSTS_DEV` e `DB_NAME_DEV` no shell; nenhum segredo foi lido ou exposto.
- **Próximo controle executável:** CT-PAT-006 — espera por aprovação/peças somente quando respaldada por registro persistido.

### Continuidade — CT-PAT-006, espera por aprovação/peças com registro, 07/12/2026

- **Base/branch:** checkpoint `f4a50d82`, branch `neritech/master`; alterações locais legítimas de outros módulos foram preservadas fora deste lote.
- **Regra/implementação:** `/v1/portal/servicos/andamentos` e a página autenticada exibem somente `AGUARDANDO_APROVACAO` com aprovação/proposta vigente sem decisão ou `AGUARDANDO_PECAS` com produto aprovado pelo cliente e não devolvido. A consulta restringe vínculo ativo, empresa, cliente, veículo e OS; estado sem prova ou código desconhecido não é mostrado. Projeção mínima e `no-store`.
- **Validação API/DB:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#etapaDeEsperaSoEExibidaQuandoHaRegistroAtivoDeAprovacaoOuPeca'` — 1/1 passou em PostgreSQL 16.16/Testcontainers/Flyway V392. Testados registros atuais, ausência/expiração/decisão, código desconhecido, item ausente, tenant cruzado, 401 e payload privado.
- **Validação autenticada:** após corrigir a descrição para abranger etapas e diagnósticos, `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — 1/1 passou; método 99,91 s, Maven 1m43s. O navegador confirmou etapas respaldadas, diagnóstico permitido, nota interna ausente e ausência de overflow em 390/640 px. `npm run typecheck` e `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs` passaram. Captura inspecionada em `evidencias/ui/portal-servicos-andamento-validado.png`.
- **Evidência:** `evidencias/l3-ct-pat-006-esperas-registradas.md`.
- **Matriz:** CT-PAT-006 `APROVADO`; total **95/168 aplicáveis aprovados, 72 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles). Portal continua NO-GO integral.
- **Ambiente:** Testcontainers isolado; nenhum dado persistente DEV, HML ou PRD foi gravado.
- **Git:** implementação, testes e evidências publicados no commit `ea5e5126` em `neritech/master`; demais alterações locais permanecem fora deste commit.
- **Próximo controle executável:** CT-PAT-007 — execução real exibida.

### Continuidade — CT-PAT-007, execução real exibida, 07/12/2026

- **Base/branch:** checkpoint `ac10992e`, branch `neritech/master`.
- **Fonte/implementação:** estado público `EM_EXECUCAO` exige OS nessa etapa, item aprovado com `status_execucao='EM_EXECUCAO'` e apontamento real do tipo `EXECUCAO` persistido em `tempos_execucao` (`EM_EXECUCAO` ou `PAUSADO`). O Portal mostra somente OS, veículo/placa e instante real de início. Sem cronômetro, item não aprovado, execução finalizada ou tenant diferente, a etapa é omitida.
- **Validação API/DB:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#execucaoSoEExibidaComServicoAprovadoEApontamentoPersistido'` — 1/1 passou em PostgreSQL 16.16/Testcontainers/Flyway V392; método 40,42 s, Maven 45,108 s. Primeira execução revelou projeção SQL incompleta do campo de data; correção aplicada e reteste direcionado aprovado.
- **Regressão do controle relacionado:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#etapaDeEsperaSoEExibidaQuandoHaRegistroAtivoDeAprovacaoOuPeca'` — 1/1 passou; método 37,62 s, Maven 41,586 s.
- **Validação autenticada:** Playwright real, `playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout`, 1/1; método 90,53 s, Maven 1m34s. Confirmou horário real, privacidade, as etapas CT-PAT-006 e responsividade 390/640 px. `npm run typecheck` e `node --check` passaram. Captura `evidencias/ui/portal-servicos-andamento-validado.png` inspecionada.
- **Evidência:** `evidencias/l3-ct-pat-007-execucao-real.md`.
- **Matriz:** CT-PAT-007 `APROVADO`; total **96/168 aplicáveis aprovados, 71 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles). Portal continua NO-GO integral.
- **Ambiente:** sem migration ou escrita persistente; Testcontainers efêmero.
- **Git:** código, testes e evidências publicados no commit `170961a5` em `neritech/master`.
- **Próximo controle independente:** CT-PAT-008 — etapas não aplicáveis omitidas.

### Continuidade — CT-PAT-008, omissão de etapas sem evidência, 07/12/2026

- **Base/branch:** checkpoint `531be0fd`, branch `neritech/master`.
- **Critério:** estados não aplicáveis à lista não podem ser inferidos: aprovação expirada/ausente, ausência de produto aprovado, status customizado apesar de aprovação registrada, execução sem cronômetro e execução finalizada são omitidos. Fallback de status desconhecido `EM_ATENDIMENTO` fica rastreado separadamente no CT-PAT-026.
- **Evidências reaproveitadas sem repetição:** CT-PAT-006 API 1/1 (exatamente dois estados válidos; status sem prova/customizado e tenant cruzado omitidos); CT-PAT-007 API 1/1 (cronômetro ausente/finalizado e tenant cruzado omitidos); Playwright autenticado 1/1 (somente estados respaldados, viewport 390/640 sem overflow). Nenhuma alteração posterior afetou esses resultados.
- **Evidência:** `evidencias/l3-ct-pat-008-etapas-nao-aplicaveis.md` e captura `evidencias/ui/portal-servicos-andamento-validado.png`.
- **Matriz:** CT-PAT-008 `APROVADO`; total **97/168 aplicáveis aprovados, 70 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles). Portal permanece NO-GO integral.
- **Git:** reaproveitamento das evidências e atualização da matriz publicados no commit `7e9bc13e` em `neritech/master`.
- **Próximo controle executável:** CT-PAT-009 — conclusão técnica não equivale a entrega.

### Continuidade — CT-PAT-009, conclusão técnica não equivale a entrega, 07/12/2026

- **Base/branch:** checkpoint `32859a48`, branch `neritech/master`.
- **Análise:** a fonte de conclusão técnica é distinta da fonte de custódia: `itens_os_servicos.data_fim_execucao/status_execucao` e `ordens_servico.data_fim_execucao` não comprovam `ordens_servico.data_entrega` nem evento real de saída.
- **Validação:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#conclusaoTecnicaDaOsNaoGeraEntregaNemEtapaEntregueNoPortal'` — 1/1 passou em PostgreSQL 16.16/Testcontainers/Flyway V392; método 37,87 s, Maven 45,835 s. OS/item foram concluídos tecnicamente, `data_entrega` ficou nula, nenhum evento `ENTREGUE` foi criado e API autenticada do Portal não retornou uma etapa de entrega; sessão ausente recebeu 401.
- **Evidência:** `evidencias/l3-ct-pat-009-conclusao-nao-entrega.md`. Não houve alteração de produção.
- **Matriz:** CT-PAT-009 `APROVADO`; total **98/168 aplicáveis aprovados, 69 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles). Portal segue NO-GO integral.
- **Ambiente:** Testcontainers efêmero; nenhuma escrita persistente em DEV/HML/PRD.
- **Git:** teste de integração, evidência e atualização da matriz publicados no commit `f0ba7bf6` em `neritech/master`.
- **Próximo controle independente:** CT-PAT-010 — fechamento financeiro não equivale a entrega.

### Continuidade — CT-PAT-010, fechamento financeiro não equivale a entrega, 07/12/2026

- **Base/branch:** checkpoint `8e21237c`, branch `neritech/master`.
- **Critério:** fatura, título e recebimento quitados não preenchem `ordens_servico.data_entrega`, não criam evento de saída e não podem gerar estado `ENTREGUE` no Portal.
- **Validação:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#recebimentoFinanceiroDaOsNaoGeraEntregaNemEtapaEntregueNoPortal'` — 1/1 passou em PostgreSQL 16.16/Testcontainers/Flyway V392; método 37,19 s, Maven 45,287 s. Fatura/título/recebimento `PAGO` persistidos; entrega e evento ausentes; API Portal com sessão não inferiu entrega.
- **Evidência:** `evidencias/l3-ct-pat-010-fechamento-nao-entrega.md`. Sem alterações de produção.
- **Matriz:** CT-PAT-010 `APROVADO`; total **99/168 aplicáveis aprovados, 68 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles). Portal permanece NO-GO integral.
- **Ambiente:** Testcontainers efêmero; nenhuma escrita persistente em DEV/HML/PRD.
- **Git:** teste financeiro, evidência e matriz publicados no commit `386dfb45` em `neritech/master`.
- **Próximo controle executável:** CT-PAT-011 — pronto para retirada explícito.

### Continuidade — CT-PAT-011, pronto para retirada explícito, 07/12/2026

- **Base/branch:** checkpoint `5a4b88ee`, branch `neritech/master`; alterações legítimas de Backoffice, relatórios, OS e artefatos permanecem fora deste lote.
- **Regra/implementação:** `PRONTO_RETIRADA` agora é status de sistema persistido: V393 o adiciona idempotentemente a empresas existentes e `StatusOSProvisioner` o disponibiliza para empresas novas. O status só aparece no Portal quando é o status atual da OS; a data deriva de `data_atualizacao`/`data_cadastro`. Prontidão não preenche `data_entrega` nem significa entrega.
- **Validação API/DB:** `PortalConviteIntegrationTest#statusProntoParaRetiradaPersistidoEExibidoSemRegistrarEntrega` — 1/1, método 37,24 s, Maven 44,044 s, PostgreSQL 16.16/Testcontainers e Flyway V393. ADMIN atualizou o status; Portal autenticado retornou a etapa e data; PostgreSQL confirmou `data_atualizacao` e `data_entrega IS NULL`; sessão ausente recebeu 401.
- **Validação Playwright:** `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` — 1/1, método 92,75 s, Maven 1m37s. Chromium autenticou no backend real, visualizou a etapa/data; sem dados internos e sem overflow em 390/640 px. Captura `evidencias/ui/portal-servicos-andamento-validado.png` inspecionada.
- **Correções de teste:** o primeiro ensaio mostrou que migration executada antes da criação da empresa sintética não substitui o provisionador; a inclusão no provisionador corrigiu a causa. O teste passou a reutilizar o status provisionado e verificar o contrato envelopado da API (`data.statusId`). Nenhuma tentativa alterou ou descartou trabalho alheio.
- **Evidência:** `evidencias/l3-ct-pat-011-pronto-para-retirada.md`.
- **Matriz:** CT-PAT-011 `APROVADO`; total **100/168 aplicáveis aprovados, 67 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles). Portal permanece NO-GO integral.
- **Ambiente:** API/DB e browser executados em Testcontainers/PostgreSQL 16; sem escrita persistente em DEV/HML/PRD. V393 validada e aplicada no banco efêmero.
- **Git:** implementação, migration, teste direcionado, evidência, captura e matriz registrados no commit `0139a0d8` em `neritech/master`.
- **Próximo controle executável:** CT-PAT-012 — entrega real registra instante.

### Continuidade — CT-PAT-012, entrega real registra instante, 07/12/2026

- **Base/branch:** `neritech/master`, retomado do commit remoto `81b3af15`; mudanças legítimas de outros módulos e capturas Playwright preexistentes foram preservadas fora deste lote.
- **Regra/implementação:** nova rota SaaS `PUT /v1/patio/atividades/{id}/entrega` exige recepção física anterior e, se a atividade tiver OS, status atual `PRONTO_RETIRADA`. Uma transação encerra a atividade e sincroniza o status `ENTREGUE`, `data_entrega`, `saida_real` e evento de auditoria. A ação exige `ADMIN`/`OS_EDITAR`, confirmação explícita na tela e respeita o tenant. V394 impede eventos `ENTREGUE` duplicados; chamadas repetidas retornam o resultado existente.
- **Validação API/DB:** `PortalConviteIntegrationTest#entregaRealExigeRecepcaoEProntidaoERegistraInstanteNoPatioENaOrdem` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; reteste após asserção temporal: método 40,69 s, Maven 47,966 s. Tentativas sem recepção e com OS `EM_EXECUCAO` foram negadas sem mutação; `LEITOR` recebeu 403; `ADMIN` registrou entrega; os três timestamps persistidos coincidem e a ordem RECEBIDA≤ENTREGUE foi validada; OS foi para `ENTREGUE`; repetição não duplicou o evento; Portal não listou a OS entregue.
- **Validação frontend:** teste de componente do Pátio passou 13/13; `npm run build` do FrontEnd passou em 65,880 s. Permanecem avisos de depreciação Sass e orçamento de estilos de outras áreas, sem erro de compilação.
- **Evidência:** `evidencias/l3-ct-pat-012-entrega-real.md`.
- **Matriz:** CT-PAT-012 `APROVADO`; **101/168 aplicáveis aprovados, 66 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal permanece NO-GO integral.
- **Ambiente:** API/DB executados em PostgreSQL Testcontainers efêmero; sem escrita em DEV persistente, HML ou PRD.
- **Próximo controle executável:** CT-PAT-013 — cancelamento sob custódia preserva guarda.

### Continuidade — CT-PAT-013, cancelamento sob custódia preserva guarda, 07/12/2026

- **Base/branch:** `neritech/master`, commit remoto `83b6b831`; alterações locais legítimas de outros módulos continuam preservadas e fora deste lote.
- **Regra/correção:** a causa era o `DELETE` de atividade ativa atualizar o estado para `CANCELADA` sem consultar eventos de custódia. Agora a operação bloqueia a linha e rejeita cancelamento quando existe evento `RECEBIDA` ou `ENTREGUE`, serializando a checagem com os fluxos de recepção e entrega. A tela não oferece cancelamento enquanto o veículo está sob custódia e orienta a registrar a entrega real.
- **Validação API/DB:** `PortalConviteIntegrationTest#cancelamentoDeAtividadeComVeiculoRecebidoPreservaCustodia` passou 1/1 em PostgreSQL 16.16/Testcontainers e Flyway V394; método 45,56 s, Maven 1m05s. Cancelar após recepção retornou 409 sem alterar estado/saída/evento; a recepção permaneceu visível no endpoint Portal. Atividade ainda não recebida foi cancelada normalmente e auditada.
- **Validação frontend:** teste de componente do Pátio passou 14/14; build Angular completo passou em 71,177 s, com avisos de Sass e orçamento de estilos existentes em outras áreas.
- **Evidência:** `evidencias/l3-ct-pat-013-cancelamento-custodia.md`.
- **Matriz:** CT-PAT-013 `APROVADO`; **102/168 aplicáveis aprovados, 65 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal continua NO-GO integral.
- **Ambiente:** integração Testcontainers efêmera; sem escrita persistente em DEV/HML/PRD. Nenhuma migration adicionada neste controle.
- **Próximo controle executável:** CT-PAT-014 — saída prevista não é saída real.

### Continuidade — CT-PAT-014, saída prevista não é saída real, 07/12/2026

- **Base/branch:** `neritech/master`, commit remoto `bb107766`; mudanças locais não relacionadas preservadas fora deste controle.
- **Validação:** `PortalConviteIntegrationTest#saidaPrevistaVencidaNaoRegistraEntregaOuSaidaFisica` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 37,76 s, Maven 46,215 s. Uma atividade com `saida_prevista` no passado manteve `saida_real` e `data_entrega` nulas, sem eventos de recepção/entrega. O Portal autenticado exibiu apenas `PRONTO_RETIRADA`; o histórico de recepções ficou vazio.
- **Evidência:** `evidencias/l3-ct-pat-014-saida-prevista.md`. Não houve alteração de código de produto nem repetição do build.
- **Matriz:** CT-PAT-014 `APROVADO`; **103/168 aplicáveis aprovados, 64 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal permanece NO-GO integral.
- **Ambiente:** banco efêmero Testcontainers; nenhuma escrita persistente DEV/HML/PRD.
- **Próximo controle executável:** CT-PAT-015 — evento cronologicamente inválido negado.

### Continuidade — CT-PAT-015, evento cronologicamente inválido negado, 07/12/2026

- **Base/branch:** `neritech/master`, commit remoto `892bc660`.
- **Evidência reaproveitada com asserção adicional:** o teste de CT-PAT-012 foi retestado após incluir comparação temporal RECEBIDA ≤ ENTREGUE. Passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 40,69 s, Maven 47,966 s. Entrega anterior à recepção retornou 409 sem mutação; a sequência aceita ficou cronológica e os instantes de saída/entrega/evento coincidiram.
- **Evidência:** `evidencias/l3-ct-pat-015-cronologia-eventos.md`.
- **Matriz:** CT-PAT-015 `APROVADO`; **104/168 aplicáveis aprovados, 63 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). CT-PAT-012 segue aprovado com a asserção acrescida. Portal permanece NO-GO integral.
- **Ambiente:** Testcontainers efêmero; nenhum dado persistente em DEV/HML/PRD foi alterado.
- **Próximo controle executável:** CT-PAT-016 — correção auditada.

### Continuidade — CT-PAT-016, correção auditada, 07/12/2026

- **Base/branch:** `neritech/master`, commit remoto `1963e767`; alterações locais de outras áreas preservadas.
- **Implementação/correção:** o histórico de atualizações era genérico e não identificava os campos corrigidos. Agora registra versão anterior/nova e campos alterados; IDs e datas incluem valor anterior/novo, enquanto o conteúdo livre de `observacaoInicial` nunca é copiado para o evento.
- **Validação API/DB:** `PortalConviteIntegrationTest#correcaoDaAtividadeRegistraCamposVersaoAutorEInstanteNoHistorico` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 38,00 s, Maven 45,225 s. A versão 0→1 e a previsão atualizada persistiram; o histórico trouxe ator, instante e descrição detalhada, sem o texto privado da observação.
- **Evidência:** `evidencias/l3-ct-pat-016-correcao-auditada.md`.
- **Evidência CT-PAT-012 atualizada:** a execução com nova asserção cronológica substitui os tempos anteriores no relatório CT-PAT-012 e no checkpoint; confirmação `RECEBIDA ≤ ENTREGUE` aprovada no reteste direcionado.
- **Matriz:** CT-PAT-016 `APROVADO`; **105/168 aplicáveis aprovados, 62 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal continua NO-GO integral.
- **Ambiente:** Testcontainers efêmero; nenhuma escrita persistente em DEV/HML/PRD.
- **Próximo controle executável:** CT-PAT-017 — recepção e entrega repetidas sem duplicar.

### Continuidade — CT-PAT-017, recepção/entrega idempotentes, 07/12/2026

- **Base/branch:** `neritech/master`, commit remoto `a7b2e485`.
- **Validação reaproveitada sem repetir testes:** CT-PAT-001 confirmou que repetir recepção mantém o mesmo instante e um evento. O reteste CT-PAT-012 confirmou que repetir entrega mantém o mesmo instante e um evento. V391/V394 mantêm índices parciais únicos; não houve mudanças posteriores nesses métodos/índices. Evidência consolidada em `evidencias/l3-ct-pat-017-repeticao-idempotente.md`.
- **Matriz:** CT-PAT-017 `APROVADO`; **106/168 aplicáveis aprovados, 61 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal continua NO-GO integral.
- **Ambiente:** evidências obtidas em PostgreSQL 16 efêmero Testcontainers; nenhuma escrita persistente em DEV/HML/PRD.
- **Próximo controle executável:** CT-PAT-018 — concorrência e versão antiga tratadas.

### Continuidade — CT-PAT-018, concorrência e versão antiga tratadas, 07/12/2026

- **Base/branch:** `neritech/master`, commit remoto `f26622f6`.
- **Validação:** `PortalConviteIntegrationTest#recepcaoEntregaConcorrentesEAtualizacaoComVersaoAntigaSaoTratadas` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 37,39 s, Maven 45,373 s. Requisições HTTP simultâneas de recepção e entrega retornaram instantes iguais e mantiveram um evento de cada tipo. Atualização versão 0→1 persistiu; versão 0 obsoleta recebeu 409 e não sobrescreveu data/versão. Atividade/OS foram concluídas em estado coerente.
- **Evidência:** `evidencias/l3-ct-pat-018-concorrencia-versao.md`.
- **Matriz:** CT-PAT-018 `APROVADO`; **107/168 aplicáveis aprovados, 60 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal continua NO-GO integral.
- **Ambiente:** backend Spring Boot de teste e PostgreSQL efêmero; nenhuma escrita persistente DEV/HML/PRD. Nenhum build repetido, pois o controle só reutilizou endpoints compilados.
- **Próximo controle executável:** CT-PAT-019 — falha de sincronização deve reverter todas as gravações.

### Continuidade — CT-PAT-019, rollback da entrega, 07/12/2026

- **Base/branch:** `neritech/master`, commit remoto `be54a555`; alterações legítimas fora do escopo permanecem preservadas.
- **Validação:** `PortalConviteIntegrationTest#falhaAoGravarEventoDeEntregaReverteOsEAtividade` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 38,76 s, Maven 45,951 s. Trigger efêmero causou falha no insert de `ENTREGUE`; endpoint devolveu 5xx e o teste confirmou rollback da OS e da atividade, preservando recepção anterior.
- **Evidência:** `evidencias/l3-ct-pat-019-rollback-entrega.md`.
- **Matriz:** CT-PAT-019 `APROVADO`; **108/168 critérios aplicáveis aprovados, 59 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal continua NO-GO integral.
- **Ambiente:** banco efêmero Testcontainers; nenhuma escrita persistente em DEV/HML/PRD; trigger e função removidos ao final do teste.
- **Próximo controle:** CT-PAT-020 — associação OS/atividade consistente.

### Continuidade — CT-PAT-020, associação OS/atividade, 07/12/2026

- **Base/branch:** `neritech/master`, CT-PAT-019 publicado no commit `9715e290`.
- **Defeito/correção:** teste reproduziu HTTP 200 ao trocar cliente/veículo da atividade sem atualizar a OS. `PatioAtividadeService` agora bloqueia a OS vinculada durante a edição e responde 409 quando a identidade cliente/veículo seria separada ou já está divergente. A atualização de outros campos preserva o caminho normal.
- **Validação:** `PortalConviteIntegrationTest#atividadeVinculadaMantemClienteEVeiculoDaOrdemDeServico` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 39,42 s, Maven 44,634 s. Criar atividade com geração de OS persistiu empresa/cliente/veículo/status/número correspondentes; tentativa autenticada de mudar cliente/veículo recebeu 409 e a versão/dados de OS permaneceram intactos. No teste inicial, 200 confirmou a falha antes da correção; depois do ajuste, 409 validou a proteção.
- **Evidência:** `evidencias/l3-ct-pat-020-associacao-os-atividade.md`.
- **Regressão direcionada:** CT-PAT-018 foi reexecutado porque a correção afeta a atualização de atividade; `recepcaoEntregaConcorrentesEAtualizacaoComVersaoAntigaSaoTratadas` passou 1/1 em 39,55 s (método), 43,539 s Maven. Evidência anterior atualizada; testes não relacionados não foram repetidos.
- **Matriz:** CT-PAT-020 `APROVADO`; **109/168 critérios aplicáveis aprovados, 58 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal permanece NO-GO integral.
- **Ambiente:** Testcontainers efêmero, sem escrita DEV/HML/PRD persistente; sem migration. A compilação e consulta SQL do teste exigiram correções de autoria antes da execução vermelha que confirmou o defeito.
- **Próximo controle executável:** CT-PAT-021 — cliente, veículo e empresa cruzados negados.

### Continuidade — CT-PAT-021, isolamento cliente/veículo/empresa, 07/12/2026

- **Base/branch:** `neritech/master`, CT-PAT-020 publicado no commit `41da20ff`.
- **Validação:** `PortalConviteIntegrationTest#clienteVeiculoEEmpresaCruzadosSaoNegadosNoPatioEPortal` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 39,24 s, Maven 46,554 s. API do Pátio recusou associação cliente-veículo incompatível e veículo de outra empresa (422); update inválido não alterou a atividade. Empresa B não leu atividade A (404), e credenciais Portal de A/B não consultaram veículos do tenant oposto (404).
- **Evidência:** `evidencias/l3-ct-pat-021-isolamento-cliente-veiculo-empresa.md`.
- **Matriz:** CT-PAT-021 `APROVADO`; **110/168 critérios aplicáveis aprovados, 57 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal permanece NO-GO integral.
- **Ambiente:** Testcontainers efêmero; sem escrita persistente em DEV/HML/PRD; nenhum código de produção alterado neste controle.
- **Próximo controle:** CT-PAT-022 — mídia interna negada ao Portal.

### Continuidade — CT-PAT-022, mídia interna não exposta, 07/12/2026

- **Base/branch:** `neritech/master`, CT-PAT-021 publicado no commit `fe32f07b`.
- **Validação API/DB:** `PortalConviteIntegrationTest#midiaInternaDoPatioNaoPodeSerAcessadaPeloPortal` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 39,26 s, Maven 47,797 s. Usuário interno baixou mídia `INTERNO`; Portal recebeu 4xx e sua projeção omitiu nome/caminho. Arquivo/registro sintético foi removido ao final.
- **Validação Playwright:** E2E autenticado real passou 1/1; método 94,56 s, Maven 98 s. BFF omitiu os metadados, o histórico visual exibiu apenas a recepção e a rota interna de download retornou 403. Captura inspecionada em `evidencias/ui/portal-ct-pat-022-midias-internas-nao-expostas.png`; saídas antigas restauradas após o E2E.
- **Evidência:** `evidencias/l3-ct-pat-022-midia-interna-negada.md`.
- **Matriz:** CT-PAT-022 `APROVADO`; **111/168 critérios aplicáveis aprovados, 56 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal continua NO-GO integral.
- **Ambiente:** banco Testcontainers e build isolado; nenhuma escrita persistente em DEV/HML/PRD. O primeiro E2E revelou somente divergência na expectativa do teste (403, não 401); expectativa corrigida e reteste passou.
- **Próximo controle executável:** CT-PAT-023 — mídia publicada autorizada.

### Continuidade — CT-PAT-023, mídia publicada autorizada, 07/12/2026

- **Branch/SHA:** `neritech/master`; implementação validada e publicada em `faca019b6abc52192201d2ceaf5c976674dec80e`.
- **Resultado:** CT-PAT-023 `APROVADO`. API filtra mídia publicada no servidor pelo vínculo ativo, empresa, cliente, veículo e estado da atividade. Download verifica MIME, tamanho, caminho sob raiz e arquivo; BFF usa stream limitado, autenticação, `no-store`/`nosniff`. Histórico de recepção exibe imagem/vídeo apenas para mídias `TODOS`.
- **Testes API/DB:** `PortalConviteIntegrationTest#midiaPublicadaDoPatioEExibidaSomenteAoVinculoAutorizado`, 1/1, PostgreSQL 16.16/Testcontainers, Flyway V394, método 38,21 s/Maven 46,926 s. Mídia INTERNO e mídia consultada por outro veículo retornaram 404; listagem alheia vazia; o arquivo publicado preservou `image/png` e bytes sintéticos originais. Registros foram removidos e a consulta final confirmou zero resíduos na tabela.
- **Playwright real:** `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout`, 1/1, autenticação Portal real, backend Spring, Next.js e Chromium; método 101,3 s/Maven 1 min 45 s. BFF/API coincidiram na projeção; browser carregou a imagem publicada e não apresentou a mídia interna. Build Next executado pelo harness E2E.
- **Evidências:** `evidencias/l3-ct-pat-023-midia-publicada-autorizada.md` e `evidencias/ui/portal-ct-pat-023-midia-publicada-autorizada.png`; captura inspecionada. Capturas preexistentes foram restauradas depois do E2E.
- **Matriz:** **112/168 aplicáveis aprovados, 55 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral continua NO-GO.
- **Ambiente:** somente Testcontainers efêmero com fixtures sintéticas; Flyway V394 executado apenas nele. Nenhuma escrita em DEV persistente, HML ou PRD.
- **Documentação oficial:** atualização no Notion foi rejeitada pela revisão automática por conflito com instrução anterior de não usar Notion/Trello; página canônica permanece sem este registro. Evidência, matriz e checkpoint locais estão atualizados; sincronização externa fica pendente.
- **Próximo controle executável:** CT-PAT-024 — revogação do vínculo bloqueia download imediatamente.

### Continuidade — CT-PAT-024, revogação bloqueia mídia, 07/12/2026

- **Base/branch:** `neritech/master`, após CT-PAT-023. Teste de API e E2E atualizados no workspace; mudanças não relacionadas preservadas.
- **Validação API/DB:** `PortalConviteIntegrationTest#revogacaoDoVinculoBloqueiaListagemEDownloadDeMidia` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 37,48 s, Maven 44,507 s. Antes da revogação, mídia sintética `TODOS` foi listada/baixada. Depois do PATCH, estado `REVOGADO` persistiu, sessão permaneceu válida, listagem/download da API retornaram 403 sem metadados e o teste confirmou uma sessão ativa; fixture removida.
- **Validação Playwright:** `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou 1/1 com backend Spring, Next.js, Chromium e sessão Portal real; método 93,99 s, Maven 98 s. Download BFF antes da revogação retornou 200; após PATCH autenticado, sessão continuou 200 e listagem/download BFF retornaram 403. A API direta é coberta pelo teste de integração com credencial vigente.
- **Ajuste de teste:** a rotina anterior de recuperação redefine a senha e invalida o JWT Portal original. Removi a chamada redundante do E2E que usava esse JWT vencido; o teste de API mantém a validação de 403 com token válido. Não houve defeito de autorização no produto.
- **Evidência:** `evidencias/l3-ct-pat-024-revogacao-bloqueia-midia.md`. Capturas anteriores foram restauradas; o controle não exige imagem adicional.
- **Matriz:** CT-PAT-024 `APROVADO`; **113/168 critérios aplicáveis aprovados, 54 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal continua NO-GO integral.
- **Ambiente:** Testcontainers efêmero; nenhuma escrita persistente DEV/HML/PRD. Sem alteração de produção ou migration.
- **Próximo controle executável:** CT-PAT-025 — previsão ausente/atrasada fiel ao estado real.

### Continuidade — CT-PAT-025, previsão ausente/atrasada fiel, 07/12/2026

- **Base/branch:** `neritech/master`, após CT-PAT-024; Portal continua em DEV isolado.
- **Análise/implementação:** a decisão oficial da tela Meus serviços permite previsão somente quando informada e proíbe inventar prazo ou percentual. A API agora projeta `ordens_servico.data_promessa`; o contrato BFF valida valor opcional; a tela identifica a previsão informada e comunica claramente quando ela não existe.
- **Validação API/DB:** `PortalConviteIntegrationTest#previsaoAusenteOuAtrasadaPermaneceFielAoRegistroDaOs` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 40,33 s, Maven 48,561 s. Duas OS PRONTO_RETIRADA mantiveram `data_entrega` nula; `data_promessa` nula continuou nula e a data vencida retornou sem alteração. O Portal não mudou status nem criou evento de entrega.
- **Validação Playwright:** `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou 1/1 com sessão real, Spring, Next.js e Chromium; método 98,23 s, Maven 102 s. Previsão vencida e cenário sem previsão apareceram em Meus serviços; viewports 390 px e 640 px passaram. Captura inspecionada.
- **Evidência:** `evidencias/l3-ct-pat-025-previsao-fiel.md` e `evidencias/ui/portal-servicos-andamento-validado.png`.
- **Matriz:** CT-PAT-025 `APROVADO`; **114/168 critérios aplicáveis aprovados, 53 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal permanece NO-GO integral.
- **Ambiente:** somente PostgreSQL/Testcontainers efêmero; sem escrita persistente DEV/HML/PRD e sem migration.
- **Próximo controle executável:** CT-PAT-026 — status customizado sem mapeamento não inventa etapa.

### Continuidade — CT-PAT-026, status customizado sem etapa inventada, 07/12/2026

- **Base/branch:** `neritech/master`, após CT-PAT-025.
- **Validação API/DB:** `PortalConviteIntegrationTest#statusCustomizadoSemMapeamentoNaoInventaEtapaNoPortal` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 37,78 s, Maven 46,791 s. Status `PAT26_CUSTOM` e OS foram mantidos no banco, mas não projetados; a OS com status conhecido foi retornada como `PRONTO_RETIRADA`.
- **Validação Playwright:** `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou 1/1, com sessão Portal, backend, Next.js e Chromium reais; método 92,42 s, Maven 96 s. BFF e tela omitiram o número e o nome do status customizado. Build isolado do Next passou.
- **Evidência:** `evidencias/l3-ct-pat-026-status-customizado.md`. Captura visual de CT-PAT-025 foi reutilizada, pois não houve alteração de apresentação; artefatos sobrescritos pelo E2E foram restaurados.
- **Matriz:** CT-PAT-026 `APROVADO`; **115/168 critérios aplicáveis aprovados, 52 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral segue NO-GO.
- **Ambiente:** somente Testcontainers efêmero; nenhuma escrita persistente DEV/HML/PRD e sem migration.
- **Próximo controle executável:** CT-PAT-027 — histórico do Portal em ordem cronológica.

### Continuidade — CT-PAT-027, histórico de recepções mais recente primeiro, 07/12/2026

- **Base/branch:** `neritech/master`, commit remoto confirmado `d2658f05` antes deste lote.
- **Critério:** para o veículo autorizado, listar chegadas físicas por `recebidaEm` decrescente e preservar os instantes dos eventos `RECEBIDA` persistidos.
- **Validação API/DB:** `PortalConviteIntegrationTest#historicoDeRecepcoesPortalListaMaisRecentePrimeiro` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 39,73 s, Maven 47,790 s. Duas atividades receberam eventos em datas diferentes; a resposta autenticada retornou primeiro a mais recente, e ambos os valores foram comparados com os registros persistidos.
- **Validação Playwright:** `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou 1/1 com sessão real, Spring, Next.js e Chromium; método 97,82 s, Maven 1 min 42 s. UI mostrou duas chegadas e a mais recente primeiro; BFF devolveu as mesmas duas datas em ordem decrescente. A captura `evidencias/ui/portal-patio-recepcao-real.png` foi inspecionada e registra ambas as entradas. Build isolado do Next passou.
- **Ajuste do teste:** o seletor de texto singular ficou ambíguo quando o cenário passou a ter duas entradas; foi substituído por uma asserção de exatamente dois headings acessíveis. A captura foi movida para depois das asserções de conteúdo/ordem. Não foi identificado defeito de produto.
- **Evidência:** `evidencias/l3-ct-pat-027-historico-cronologico.md` e `evidencias/ui/portal-patio-recepcao-real.png`.
- **Matriz:** CT-PAT-027 `APROVADO`; **116/168 critérios aplicáveis aprovados, 51 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral permanece NO-GO.
- **Ambiente:** Testcontainers efêmero; nenhuma escrita persistente em DEV/HML/PRD, nenhuma migration e nenhum código de produção alterado. Capturas não relacionadas ao CT foram restauradas ao estado anterior ao E2E.
- **Próximo controle executável:** CT-PAT-028 — observações internas excluídas do Portal.

### Continuidade — CT-PAT-028, observações internas excluídas, 07/12/2026

- **Base/branch:** `neritech/master`, após publicação do CT-PAT-027 no commit `2acd9b18`.
- **Critério:** os valores de `patio_atividades.observacao_inicial` e `ordens_servico.observacoes_internas` permanecem persistidos, mas não são retornados pelo endpoint de recepções, BFF ou tela do histórico, incluindo os nomes dos campos internos.
- **Validação API/DB:** `PortalConviteIntegrationTest#observacoesInternasDePatioEOrdemNaoSaoExpostasNoHistoricoPortal` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 40,58 s, Maven 49,707 s. O teste confirmou os dois valores no banco após a consulta e sua ausência no JSON autenticado, bem como a ausência das chaves `observacaoInicial` e `observacoesInternas`.
- **Validação Playwright:** `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou 1/1 com sessão real, Spring, Next.js e Chromium; método 96,04 s, Maven 1 min 40 s. O BFF não continha os dois canários nem campos internos; a tela também não renderizou as notas. Build isolado do Next passou.
- **Evidência:** `evidencias/l3-ct-pat-028-observacoes-internas.md`; captura visual inspecionada em `evidencias/ui/portal-patio-recepcao-real.png`.
- **Matriz:** CT-PAT-028 `APROVADO`; **117/168 critérios aplicáveis aprovados, 50 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral permanece NO-GO.
- **Análise de código:** consulta e DTO do histórico usam projeção explícita com placa, marca, modelo e instantes `RECEBIDA`; não foi encontrado campo/consulta de observação interna. Nenhuma alteração de produção ou migration foi necessária.
- **Ambiente:** somente Testcontainers efêmero; sem escrita em DEV persistente, HML ou PRD.
- **Próximo controle executável:** CT-PAT-029 — comprovante de entrada autorizado.

### Continuidade — CT-PAT-029, comprovante de entrada autorizado, 07/12/2026

- **Base/branch:** `neritech/master`, base remota anterior `680ad13d`; implementação publicada em `fd420993`.
- **Critério:** somente evento real `RECEBIDA` no vínculo/cliente/veículo/empresa autorizados gera comprovante PDF; o documento identifica oficina, veículo, placa, instante e ID persistidos, sem previsão ou nota interna; acessos sem sessão/escopo são negados.
- **Implementação:** histórico do Portal agora expõe o ID do evento físico como string. O backend gera o PDF pelo Jasper a partir da consulta escopada do evento `RECEBIDA`. A rota BFF exige sessão e vínculo e retorna anexo `application/pdf`, privado/no-store e nosniff. O link só aparece junto a uma recepção real.
- **Validação API/DB:** `PortalConviteIntegrationTest#comprovanteEntradaPdfExigeEventoRealEVinculoAoVeiculo` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 39,70 s, Maven 48,129 s. Previsão futura não gerou entrada/comprovante; após a recepção real, o ID e timestamp da API coincidiram com PostgreSQL e o PDF identificado pelo conteúdo extraído. Dados internos e data prevista ausentes. Evento inexistente/veículo/empresa diferentes retornaram 404; sessão ausente retornou 401; headers de download e assinatura PDF passaram.
- **Validação Playwright:** `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou 1/1 com login real, Spring, Next e Chromium; método 98,33 s, Maven 1 min 42 s. Dois eventos reais exibiram dois links; o BFF autenticado entregou PDF e cabeçalhos esperados sem o canário de observação interna. Build isolado Next passou.
- **Evidência:** `evidencias/l3-ct-pat-029-comprovante-entrada.md`; captura inspecionada `evidencias/ui/portal-patio-recepcao-real.png`. Capturas não relacionadas ao controle foram restauradas ao baseline.
- **Matriz:** CT-PAT-029 `APROVADO`; **118/168 critérios aplicáveis aprovados, 49 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal permanece NO-GO integral.
- **Ambiente:** PostgreSQL Testcontainers efêmero, migrations até V394; sem escrita persistente DEV/HML/PRD e sem nova migration.
- **Publicação:** implementação no commit `fd420993`, push confirmado em `origin/neritech/master`.
- **Próximo controle executável:** CT-PAT-030 — comprovante de entrega autorizado.

### Continuidade — CT-PAT-030, comprovante de entrega autorizado, 07/12/2026

- **Base/branch:** `neritech/master`, após publicação CT-PAT-029 em `e06cc7e9`; implementação publicada em `735c5db3`.
- **Critério:** somente evento físico `ENTREGUE`, atividade concluída e saída real persistida/coerente, sob vínculo/cliente/veículo/empresa autorizados, permite listar e gerar comprovante. Previsões ou acesso sem escopo não produzem documento.
- **Implementação:** API adiciona histórico das entregas físicas, filtrado por empresa/cliente/veículo e estado concluído. Jasper gera PDF baseado no evento `ENTREGUE` e campos reais do veículo/oficina. BFF exige sessão e vínculo para listagem e download; a página do histórico separa as chegadas das entregas e oferece o download somente para evento real.
- **Validação API/DB:** `PortalConviteIntegrationTest#comprovanteEntregaPdfExigeEventoDeSaidaRealEVinculoAoVeiculo` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 40,41 s, Maven 49,000 s. Tentativa antes de recepção não mutou saída/eventos; previsão futura deixou o histórico vazio. Após entrega real, saída real do Pátio, `data_entrega` da OS e evento ENTREGUE coincidiram. PDF e headers passaram; evento ausente, outro veículo/empresa e sem sessão foram negados.
- **Validação Playwright:** `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou 1/1 com login real, Spring, Next e Chromium; método 121,9 s, Maven 2 min 10 s. Três entradas e uma entrega foram mostradas separadamente; o BFF listou e baixou o comprovante real. Build isolado Next passou. Captura inspecionada `evidencias/ui/portal-ct-pat-030-entrega-real.png`.
- **Evidência:** `evidencias/l3-ct-pat-030-comprovante-entrega.md`. Capturas não relacionadas ao controle foram restauradas ao baseline.
- **Matriz:** CT-PAT-030 `APROVADO`; **119/168 critérios aplicáveis aprovados, 48 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral permanece NO-GO.
- **Ambiente:** Testcontainers descartável, migrations até V394; nenhuma escrita persistente DEV/HML/PRD, sem migration nova.
- **Publicação:** implementação e teste no commit `735c5db3`, push confirmado em `origin/neritech/master`.
- **Próximo controle executável:** CT-PAT-031 — Jasper sem dados de outras empresas.

### Continuidade — CT-PAT-031, Jasper sem dados de outras empresas, 07/12/2026

- **Base/branch:** `neritech/master`, implementação CT-PAT-030 publicada em `735c5db3`; checkpoint documental remoto `ceca02d8`.
- **Critério:** o comprovante Jasper de uma entrega contém somente dados da oficina, cliente, veículo e evento autorizados; canários persistidos de outra empresa não podem aparecer no documento.
- **Validação API/DB:** `PortalConviteIntegrationTest#comprovanteEntregaPdfExigeEventoDeSaidaRealEVinculoAoVeiculo` passou 1/1, sem falhas/erros, em PostgreSQL 16.16/Testcontainers; método 43,88 s, Maven 52,839 s; Flyway V394. Uma segunda oficina foi criada com nome e veículo-canário. O texto extraído do comprovante autorizado não continha nenhum dos canários. A consulta de produção escopa os dados por empresa, cliente, veículo e evento `ENTREGUE`, e o Jasper recebe parâmetros explícitos. Evento inexistente, veículo não vinculado e empresa diferente retornaram 404; sessão ausente retornou 401.
- **Playwright:** evidência autenticada do CT-PAT-030 foi reutilizada: login Portal real, backend Spring, Next.js/Chromium e download do PDF via BFF. O controle CT-PAT-031 alterou somente o cenário/as afirmações do teste de integração, sem modificar API, BFF, tela ou template; por isso repetir o E2E não acrescentaria cobertura útil.
- **Evidência/matriz:** `evidencias/l3-ct-pat-031-jasper-sem-dados-alheios.md`; captura do fluxo BFF já inspecionada em `evidencias/ui/portal-ct-pat-030-entrega-real.png`. CT-PAT-031 `APROVADO`; **120/168 aplicáveis aprovados, 47 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal permanece NO-GO integral.
- **Ambiente:** somente PostgreSQL Testcontainers descartável, migrations até V394; nenhuma escrita persistente em DEV/HML/PRD.
- **Próximo controle executável:** CT-PAT-032 — fluxo mobile com login real.

### Continuidade — CT-PAT-032, fluxo mobile com login real, 07/12/2026

- **Base/branch:** `neritech/master`, CT-PAT-031 publicado em `288872d5`.
- **Critério:** cliente autentica pelo Portal real em viewport mobile, abre o histórico autorizado, visualiza entrega física e baixa o comprovante protegido pelo BFF sem overflow horizontal.
- **Validação Playwright:** `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou 1/1, sem falhas; método 106,4 s, Maven 1 min 55 s. PostgreSQL 16.16/Testcontainers, Spring Boot, Next.js e Chromium reais; Flyway V394. O novo contexto Playwright usou 390 × 844, emulação mobile, toque e escala 2. Login foi realizado no formulário com credenciais sintéticas da fixture; heading/link da entrega ficaram visíveis, larguras de `document` e `body` couberam no viewport, e o toque no link iniciou download do PDF pelo BFF. Assinatura, tamanho e nome do arquivo foram validados.
- **Evidência:** `evidencias/l3-ct-pat-032-mobile-comprovante-entrega.md`; captura mobile inspecionada `evidencias/ui/portal-ct-pat-032-mobile-entrega.png`. As capturas anteriores foram restauradas ao baseline; somente a captura CT-PAT-032 foi mantida.
- **Matriz:** CT-PAT-032 `APROVADO`; **121/168 aplicáveis aprovados, 46 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral permanece NO-GO.
- **Ambiente:** exclusivamente banco Testcontainers efêmero e dados de QA; nenhuma escrita persistente em DEV/HML/PRD, sem alterações de produção ou migrations.
- **Próximo controle executável:** CT-AGD-001 — pedido de agendamento por turno sem reserva.

### Continuidade — CT-AGD-001 a CT-AGD-003, solicitação de agendamento, 07/12/2026

- **Base/branch:** `neritech/master`, após CT-PAT-032 em `e4b1ca9c`; nenhuma alteração alheia ao Portal foi incluída.
- **Fonte/critério:** decisão 06 do Portal: o cliente informa oficina/vínculo autorizado, veículo autorizado, serviço e preferência de data e turno; a equipe da oficina analisa a solicitação. O pedido não reserva horário automaticamente.
- **Implementação:** nova tela `/agendamentos`, BFF Portal com sessão/vínculo/CSRF, endpoint GET/POST com `no-store`, DTO restrito e persistência na `agd_lista_espera`. Veículo é validado por ID, empresa e cliente do vínculo ativo; data passada e turnos fora de manhã/tarde são recusados. Nenhuma escrita em `agd_agendamentos`.
- **Teste API/DB:** `PortalConviteIntegrationTest#pedidoDeAgendamentoPorTurnoUsaAgendaSemReservarHorarioEIsolaVeiculo` passou 1/1, sem falhas/erros; método 42,47 s, Maven 53,191 s. PostgreSQL 16.16/Testcontainers, Flyway V394. Pedido válido persistiu com cliente/empresa/veículo corretos e status `AGUARDANDO`; email ficou restrito à coluna operacional, e email/telefone/urgência não aparecem no DTO. A contagem de horários reservados não mudou. Data passada retornou 422; veículo de terceiro 404; ausência de sessão 401.
- **Teste UI autenticado:** `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou 1/1, sem falhas/erros; método 104,2 s, Maven 1 min 53 s. Login real, preenchimento/envio da tela, HTTP 201, status mostrado e releitura pela listagem BFF foram verificados.
- **Validações:** `PortalCliente` typecheck, `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs` e `git diff --check` passaram. Captura da tela inspecionada em `evidencias/ui/portal-agendamento-pedido-real.png`; capturas preexistentes foram restauradas ao baseline.
- **Matriz/evidência:** CT-AGD-001, CT-AGD-002 e CT-AGD-003 aprovados individualmente em `evidencias/l3-ct-agd-001-003-pedido-por-turno.md`. Totais: **124/168 aplicáveis aprovados; 43 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral permanece NO-GO.
- **Ambiente:** banco Testcontainers efêmero; sem nova migration e sem escrita persistente DEV/HML/PRD.
- **Próximo controle executável:** CT-AGD-004 — idempotência de solicitações repetidas.

### Continuidade — CT-AGD-004, idempotência da solicitação, 07/12/2026

- **Base/branch:** `neritech/master`, CT-AGD-001 a 003 publicado em `b74fb5e1`; este lote acrescenta idempotência persistente à solicitação.
- **Implementação:** migration V395 cria o ledger idempotente ligado ao tenant, cliente, conta, vínculo e registro da lista de espera; chave UUID e SHA-256 canônico do payload; unicidade por escopo/chave e advisory transaction lock para serializar replays concorrentes. O BFF encaminha a chave, e a tela mantém a mesma chave em retry enquanto os dados não mudam.
- **API/DB:** `PortalConviteIntegrationTest#pedidoDeAgendamentoPorTurnoUsaAgendaSemReservarHorarioEIsolaVeiculo+repeticaoDaSolicitacaoDeAgendamentoEhIdempotente` passou 2/2, sem falhas/erros; método 40,42 s, Maven 49,176 s. PostgreSQL 16.16/Testcontainers, migrations até V395. Primeira chamada 201; replay igual 200, mesmo ID e `repetida=true`; payload diferente com mesma chave 409; uma linha de lista e um registro idempotente com hash válido. CT-AGD-001 a 003 foram revalidados no mesmo lote.
- **Playwright autenticado:** `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou 1/1, sem falhas/erros; método 101,9 s, Maven 1 min 46 s. Validou criação via formulário/BFF, chave enviada, releitura, replay 200 mesmo ID e colisão de payload 409. Uma solicitação permaneceu persistida; nenhum horário foi reservado.
- **Validações:** typecheck do Portal, sintaxe do smoke Playwright e `git diff --check` passaram. Captura `evidencias/ui/portal-agendamento-pedido-real.png` inspecionada; outras capturas geradas pelo smoke foram restauradas ao baseline.
- **Matriz/evidência:** CT-AGD-004 `APROVADO`; evidência `evidencias/l3-ct-agd-004-idempotencia.md`. CT-AGD-001 a 003 continuam aprovados e retestados após V395. Totais: **125/168 aplicáveis aprovados; 42 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral permanece NO-GO.
- **Próximo controle executável:** CT-AGD-005 — confirmação real da solicitação pela equipe da oficina.

### Continuidade — CT-AGD-005 e CT-AGD-006, confirmação/recusa pela oficina, 07/12/2026

- **Base/branch:** `neritech/master`, implementação publicada no commit `642f5e04`, após integrar os commits remotos compatíveis `f9f46469` e `1e009f9c`. Nenhuma alteração alheia ao Portal foi incluída.
- **Critério:** a equipe autenticada só trata pedidos do próprio tenant. Confirmar cria um compromisso real na Agenda, na data/turno solicitado e com horário dentro do período, sem fingir aceite do cliente. Recusar muda o pedido e não cria reserva.
- **Implementação:** API tenant-scoped com permissão de leitura/edição da Agenda; projeção de resposta sem contato do cliente; lock da linha e transição condicional; confirmação usa `AgendamentoService` existente e persiste a associação pedido–agendamento na mesma transação. Recusa usa estado `RECUSADO`, adicionado por V396 sem remover estados anteriores. Portal mostra o estado e horário efetivos.
- **API/DB:** `PortalConviteIntegrationTest#oficinaConfirmaSolicitacaoPortalComHorarioRealEIsolamentoDoTenant` passou **1/1** em PostgreSQL 16.16/Testcontainers, migrations até V396; método 39,08 s, Maven 42,871 s. Cobriu resposta sanitizada, tenant diferente 404, período/horário inválido sem reserva, confirmação persistida como `APP/AGENDADO` com `confirmado_cliente=false`, horário refletido no Portal, conflito de replay, recusa sem `agd_agendamentos` e autenticação/permissão negativa.
- **Playwright:** `PortalConviteIntegrationTest#playwrightEquipeConfirmaERecusaPedidosPortalNaAgendaInterna` passou **1/1**; método 93,66 s, Maven 1 min 41 s. Angular, Spring e Chromium de sistema; login real pela tela, usuário de teste vinculado a funcionário, confirmação e recusa pela UI e asserções finais em PostgreSQL. Captura visual inspecionada em `evidencias/ui/portal-agenda-oficina-confirmacao-real.png`.
- **Ajustes limitados ao executor de teste:** health check usa conexão TCP após o Angular compilar; Playwright aponta para `/usr/bin/chromium` existente; porta local escolhida pertence à lista já autorizada na configuração de CORS do contexto de teste. Não houve download de browser nem mudança em configurações HML/PRD. O viewport/screenshot foi limitado para reduzir crashes do renderer.
- **Regressões focadas:** spec Angular do componente passou **11/11** e typecheck do Portal Next passou após a implementação; sem alteração de produção nesses frontends após os resultados. `git diff --check` validado após a edição do checkpoint.
- **Evidência/matriz:** `evidencias/l3-ct-agd-005-006-oficina-confirmacao-recusa.md`; CT-AGD-005 e CT-AGD-006 aprovados independentemente. Totais: **127/168 critérios aplicáveis aprovados; 40 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral permanece NO-GO.
- **Commit/publicação:** `642f5e04 feat(portal): confirma e recusa pedidos de agenda`; push fast-forward confirmado em `origin/neritech/master`, sem force-push.
- **Ambiente:** somente PostgreSQL Testcontainers efêmero; sem escrita em DEV persistente, HML ou PRD. V396 aplicada apenas ao banco efêmero.
- **Próximo controle executável:** CT-AGD-007 — aceite de contraproposta pelo cliente. A decisão D06 exige aceite do cliente antes da reserva; o contrato de contraproposta exige que a oficina escolha um prazo explícito, sem assumir uma duração padrão.

### Continuidade — CT-AGD-007 a CT-AGD-009, contraproposta e aceite concorrente, 07/12/2026

- **Base/branch:** `neritech/master`, commit publicado `77c2bb89`; alterações locais alheias preservadas e fora do staging deste lote.
- **Regra:** a decisão D06 exige aceite do cliente antes de reservar a alternativa. O contrato técnico exige deadline explícito escolhido pela oficina. Não existe duração padrão aprovada; propostas antigas sem deadline não são aceitas e precisam ser reenviadas.
- **Implementação:** V397 adiciona os campos da oferta; V398 adiciona `contraproposta_expira_em` nullable, sem mudar linhas legadas. O formulário da oficina exige data/hora em horário de Brasília. A API rejeita deadline não futuro. O Portal exibe o prazo e bloqueia aceite vencido ou ausente. A API valida tenant/vínculo, versão e deadline e só associa a reserva `APP/AGENDADO` após aceite na mesma transação.
- **API/DB:** `clienteAceitaSomenteContrapropostaAtualEReservaSoDepoisDoAceite`, `contrapropostaExpiradaNaoCriaReserva` e `duasAceitacoesConcorrentesCriamUmaUnicaReserva` passaram 3/3; PostgreSQL 16.16/Testcontainers, Flyway V398; método 40,13 s, Maven 48,789 s. Proposta vencida e versão antiga retornaram 409 sem reserva; proposta válida foi aceita, replay foi recusado e concorrência resultou em 200/409 com uma reserva final.
- **Cobertura de borda retestada:** após adicionar os casos de deadline já passado e proposta legada sem `contraproposta_expira_em`, os dois testes afetados passaram 2/2; método 42,42 s, Maven 51,629 s. Prazo passado recebeu 422 mantendo `AGUARDANDO`; deadline nulo recebeu 409 e não gerou compromisso.
- **Playwright real:** cliente Portal autenticado passou 1/1 (método 105,2 s; Maven 1 min 49 s); tela exibiu prazo e aceite gerou reserva persistida. Equipe da oficina autenticada passou 1/1 (método 126,6 s; Maven 2 min 10 s); o formulário Angular enviou deadline explícito e não reservou antes do aceite. Os dois E2Es usaram Spring, Chromium e PostgreSQL Testcontainers V398.
- **Regressões focadas:** spec Angular de solicitações 12/12; Portal `npm run typecheck`; sintaxe dos dois smokes e `git diff --check` passaram. As capturas de contraproposta pendente/aceita, pedido do cliente e Agenda interna foram inspecionadas; capturas não relacionadas foram restauradas ao baseline.
- **Evidência/matriz:** `evidencias/l3-ct-agd-007-009-contraproposta.md`; CT-AGD-007, -008 e -009 continuam `APROVADO` com critérios independentes. Totais inalterados: **130/168 aplicáveis aprovados, 37 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal segue NO-GO integral.
- **Ambiente/publicação:** somente Testcontainers descartável; sem escrita persistente em DEV, HML ou PRD. V398 foi aplicada apenas no banco efêmero. O lote de V398 e sua evidência será publicado em commit incremental após a revisão.
- **Próximo controle executável:** CT-AGD-010 — reagendamento preserva a reserva atual até a nova confirmação.

### Continuidade — CT-AGD-010, reagendamento do compromisso confirmado, 07/12/2026

- **Base/branch:** `neritech/master`, sobre `eb71acbd`. Implementação e testes publicados no commit `01078d6b`. Alterações locais de outros módulos e capturas preexistentes foram preservadas e ficaram fora do commit.
- **Regra vigente:** D06 mantém o compromisso original enquanto a oficina analisa a solicitação. Horário contraproposto só vira compromisso depois do aceite do cliente. A reserva automática continua fora do fluxo.
- **Implementação:** V399 adiciona escopo por empresa/cliente/veículo/conta/vínculo a `agd_reagendamentos` e preserva solicitações históricas como `LEGADO`. API de cliente exige autenticação e vínculo ativo; fila e ações da oficina usam permissão da Agenda e escopo tenant. A substituição do compromisso original e criação do novo ocorrem com lock e transação. BFF e Portal mostram o histórico, proposta, vencimento e resultado. A tela Angular da Agenda permite confirmar o horário exato pedido, recusar ou enviar contraproposta com prazo explícito.
- **API/DB:** `pedidoDeReagendamentoPreservaCompromissoEExigeVinculoAtivo`, `contrapropostaNaoReservaEAceiteConfirmaNovoCompromissoSemPerderAntigoEmFalha` e `confirmacaoDiretaDoHorarioPedidoCriaCompromissoEEncerraOAnteriorNaMesmaTransacao` passaram 3/3 em PostgreSQL 16.16/Testcontainers com Flyway V399. Os casos verificaram reserva original mantida enquanto pendente, escopo e autenticação, ausência de reserva na contraproposta, rollback após conflito e troca por novo compromisso somente na confirmação.
- **Playwright real:** `playwrightClienteSolicitaEAceitaReagendamentoComBackendReal` passou 1/1 (método 45,97 s; Maven 49,575 s). Build isolado Next 16.4.3, Spring, Chromium e login real; cliente solicitou reagendamento, a oficina enviou contraproposta pela API interna autenticada e o cliente aceitou pela UI. O PostgreSQL confirmou o estado final. Captura `evidencias/ui/portal-agendamento-reagendamento-real.png` inspecionada.
- **Regressões focadas:** `solicitacoes.spec.ts` passou 14/14 com Chromium headless; `PortalCliente/npm run typecheck`, `node --check` do executor Playwright e `git diff --check` passaram. O aviso de sucesso do reagendamento foi posicionado junto ao histórico e o fluxo Playwright final foi retestado.
- **Evidência/matriz:** `evidencias/l3-ct-agd-010-reagendamento.md`; CT-AGD-010 `APROVADO`. Totais: **131/168 critérios aplicáveis aprovados, 36 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral permanece NO-GO.
- **Ambiente:** V399 foi aplicada somente em PostgreSQL Testcontainers. Nenhuma escrita persistente em DEV, HML ou PRD.
- **Publicação:** `01078d6b` publicado em `origin/neritech/master`; evidência, matriz e checkpoint serão publicados em commit documental incremental.
- **Próximo controle executável:** CT-AGD-011 — pedido de cancelamento distinto do cancelamento efetivo.

### Continuidade — CT-AGD-011, pedido de cancelamento separado do efetivo, 07/12/2026

- **Base/branch:** `neritech/master`, após implementação CT-AGD-010. Código do CT-AGD-011 publicado no commit `e5ac0a3b`; alterações locais alheias preservadas e excluídas.
- **Regra vigente:** D06 permite solicitar cancelamento, mas o pedido não altera o compromisso. A oficina responde; confirmação cancela, recusa mantém reservado. Histórico fica consultável no Portal.
- **Implementação:** V400 cria tabela específica, escopada por empresa/cliente/veículo/agenda/conta/vínculo, preserva histórico e impede pedidos abertos duplicados. API/BFF exige autenticação e vínculo ativo; fila interna exige permissões da Agenda. Confirmar cancela o compromisso e resolve o pedido na mesma transação; recusar conserva o status anterior. Rotas internas legadas sincronizam pedidos Portal. Cancelamento e reagendamento em análise são mutuamente exclusivos.
- **API/DB:** sete testes de integração passaram em PostgreSQL 16/Testcontainers com Flyway V400: pedido mantém status/reserva; duplicidade, outro tenant e fluxo oposto são bloqueados; confirmação cancela; recusa mantém o agendamento e permite novo pedido; sincronização por endpoint interno e pelo fluxo legado. O método de sincronização foi expandido e retestado isoladamente, 1/1.
- **Interfaces:** regressão focada da Agenda `solicitacoes.spec.ts` passou 16/16; `PortalCliente/npm run typecheck` passou. Playwright real passou 1/1: login Portal, reagendamento confirmado, pedido de cancelamento mantendo a reserva, decisão interna autenticada, histórico atualizado e estado confirmado no banco. Captura final inspecionada em `evidencias/ui/portal-agendamento-reagendamento-real.png`.
- **Evidência/matriz:** `evidencias/l3-ct-agd-011-cancelamento.md`; CT-AGD-011 `APROVADO`. Totais: **132/168 aplicáveis aprovados, 35 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal continua NO-GO integral.
- **Ambiente:** V400 e dados de teste somente em PostgreSQL Testcontainers. Nenhuma escrita persistente em DEV/HML/PRD.
- **Publicação:** commit de código `e5ac0a3b` publicado em `origin/neritech/master`; evidência/matriz/checkpoint aguardam commit documental incremental.
- **Sincronização externa:** tentativa de atualização da página canônica do Notion foi rejeitada pela revisão automática por classificar status, commits e caminhos internos de evidência como saída sensível. Nenhuma alternativa foi tentada; fonte local permanece atualizada.
- **Próximo controle executável:** CT-AGD-012 — concluído e não compareceu somente por fonte interna.

### Continuidade — CT-AGD-012, histórico terminal da Agenda interna, 07/12/2026

- **Fonte oficial:** a página canônica D06 foi consultada em 07/12/2026 às 15:07 UTC. Confirma que Agendamentos deve mostrar próximos agendamentos e histórico, com estados “concluído” e “não compareceu”, integrados à Agenda interna.
- **Implementação:** API `GET /v1/portal/agendamentos/historico`, BFF com normalização estrita e seção de histórico na tela. A consulta usa `agd_agendamentos.status`, escopa empresa/cliente e veículo autorizado, retorna somente status `CONCLUIDO`/`NAO_COMPARECEU` e não inclui observações internas. O Portal não oferece controles de alteração; tentativa de mudança com credencial Portal é negada. Pedidos originados no Portal continuam refletindo o estado terminal real sem alterar o estado operacional da lista de espera.
- **Validação API/DB:** `portalRefleteConclusaoENaoComparecimentoDaAgendaSemPermitirGravacaoPeloCliente` passou 1/1, PostgreSQL 16.16/Testcontainers, Flyway V400 descartável. Foram confirmados os dois estados, request adulterado 400 sem persistir, alteração pela credencial Portal 401, acesso sem sessão 401, isolamento de outra oficina e projeção sem campos internos.
- **Validação Playwright:** `playwrightClienteSolicitaReagendamentoECancelamentoComBackendReal` passou 1/1 com login real. O cliente consultou agendamentos concluído/não compareceu criados e atualizados pela Agenda; as labels apareceram no histórico sem ações de escrita. O fluxo também revalidou reagendamento e cancelamento dos CT-AGD-010/011. O teste executou build de produção isolado do Next.
- **Frontend e inspeção:** `PortalCliente npm run typecheck`, sintaxe do executor Playwright e `git diff --check` passaram. Captura `evidencias/ui/portal-agendamento-reagendamento-real.png` inspecionada visualmente.
- **Persistência:** nenhuma migration nova. Fixtures e Flyway V400 somente no PostgreSQL efêmero Testcontainers; DEV persistente, HML e PRD não receberam escrita.
- **Evidência/matriz:** `evidencias/l3-ct-agd-012-status-agenda-interno.md`; CT-AGD-012 `APROVADO`. Totais: **133/168 aplicáveis aprovados, 34 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral continua NO-GO.
- **Publicação de código:** commit `583e7def` publicado em `origin/neritech/master`. Evidência, matriz e checkpoint estão neste lote documental.
- **Próximo controle executável:** CT-PROJ-002 — isolamento entre oficinas A/B nas projeções do Portal.

### Continuidade — CT-PROJ-002, projeções isoladas por oficina, 07/12/2026

- **Base/branch:** `neritech/master`, sobre `73d3aaae` (CT-AGD-012). Alterações locais preexistentes de OS, Relatórios, Compras, outras telas/artefatos e capturas fora deste controle foram preservadas.
- **Escopo/aplicabilidade:** CT-PROJ-002 verifica Início/listagem de veículos nos vínculos A/B, transição de oficina e abas simultâneas. Seções aplicáveis 01–07, 12, 14, 17–23, 25–27, 30, 32, 36–42; não aplicáveis 08–11, 13, 15–16, 24, 28–29, 31, 33–35, com justificativas registradas na evidência. Não houve alteração de produção nem necessidade de avaliar outros módulos.
- **Teste/resultado:** Playwright real `playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou **1/1**, sem falhas/erros. Teste 95,70 s; Maven 1 min 45 s; PostgreSQL 16.16/Testcontainers e Flyway V400 (45 migrations; validação/migração 2,99 s). Início e lista demonstraram A=1, B=2, retorno B→A=1; BFF listou exatamente os dois veículos B; transição limpou dados antigos; duas abas mantiveram contextos separados. Consultas finais confirmaram os veículos em suas empresas/clientes. As quatro capturas citadas na evidência foram inspecionadas.
- **Correções do executor Playwright:** título `Agendamentos` agora usa correspondência exata porque CT-AGD-012 acrescentou títulos homônimos. A primeira tentativa do cenário A/B revelou colisão entre placas sintéticas com prefixo comum; a fixture foi ajustada para prefixos distintos. O segundo reteste completo passou. Sem defeito de produção identificado.
- **Evidência/matriz:** `evidencias/l3-ct-proj-002-isolamento-oficinas.md`; CT-PROJ-002 `APROVADO`. Totais: **134/168 aplicáveis aprovados, 33 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). O Portal continua NO-GO integral.
- **Persistência/publicação:** somente PostgreSQL efêmero Testcontainers; DEV persistente, HML e PRD sem escrita. O `git diff --check` direcionado passou; a checagem global acusa espaços finais em offsets do PDF de orçamento já modificado fora deste lote, preservado e excluído. Próximo commit incluirá apenas os testes, evidência, matriz, checkpoint e quatro capturas deste controle; nenhuma credencial ou sessão será versionada.
- **Sincronização documental externa:** não realizada nesta execução; a Skill de engenharia vigente orienta não consultar Notion ou Trello. O checkpoint e a matriz locais são a fonte desta retomada.
- **Próximo controle executável:** CT-PROJ-003 — veículo atual autorizado.

### Continuidade — CT-PROJ-003, veículo atual autorizado, 07/12/2026

- **Base/branch:** `neritech/master`, commit anterior `4b7e4032`. O serviço/controlador de veículos seguem sem alterações desde `74313339`; tela de lista/histórico foi revalidada pelo E2E real após as mudanças recentes.
- **Critério:** apenas veículos pertencentes à empresa e ao cliente do vínculo ativo podem ser listados; vínculo de terceiro, ausente, suspenso ou revogado não libera dados. Dados identificadores do proprietário anterior não aparecem na conta atual.
- **Evidências reutilizadas:** `evidencias/l2-vinculo-veiculos.md` registra o teste API/PostgreSQL de dois clientes, escopo por empresa/cliente, vínculo indevido e bloqueio de estados inativos. `evidencias/l2-ct-iso-008-proprietario-anterior.md` registra transferência e privacidade. O teste amplo `playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` acabou de passar 1/1 após CT-PROJ-002, confirmou o veículo atual via API e UI e não encontrou campos ou marcadores do proprietário anterior. A captura revisada foi atualizada. Testes anteriores foram reutilizados porque o código de autorização/listagem e o critério permanecem equivalentes; nenhuma repetição adicional foi necessária.
- **Evidência/matriz:** `evidencias/l3-ct-proj-003-veiculo-atual-autorizado.md`; CT-PROJ-003 `APROVADO`. Totais: **135/168 aplicáveis aprovados, 32 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral segue NO-GO.
- **Persistência/publicação:** nenhuma alteração de produção; evidência baseada em PostgreSQL 16/Testcontainers das execuções citadas. Próximo commit inclui somente relatório, matriz, checkpoint e a captura atualizada `portal-proprietario-anterior-nao-exposto.png`.
- **Próximo controle executável:** CT-PROJ-004 — imagem ausente sem dado fictício.

### Continuidade — CT-PROJ-004, ausência de imagem sem dado fictício, 07/12/2026

- **Base/branch:** `neritech/master`, commit anterior `b09e2db3`. O endpoint, o contrato do BFF e a lista de veículos não mudaram após as evidências reusadas.
- **Critério:** sem documento de imagem cadastrado, a API mantém `imagemDocumentoId` nulo e a tela não apresenta foto falsa/quebrada; ícone neutro é permitido.
- **Validação:** teste API/PostgreSQL em `evidencias/l2-vinculo-veiculos.md` já verificou campo de imagem nulo. Inspeção do contrato confirmou que null é preservado. A lista atual usa somente o ícone `CarFront`, sem `<img>` ou URL padrão; captura recente do Playwright real foi visualmente revisada. Não repeti testes porque código e condições são equivalentes.
- **Evidência/matriz:** `evidencias/l3-ct-proj-004-imagem-ausente.md`; CT-PROJ-004 `APROVADO`. Totais: **136/168 aplicáveis aprovados, 31 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral continua NO-GO.
- **Persistência/publicação:** não houve alteração de produção nem escrita nova no banco. Próximo lote será documental, com a evidência e atualização da matriz/checkpoint.
- **Próximo controle executável:** CT-PROJ-005 — privacidade na transferência de proprietário.

### Continuidade — CT-PROJ-005, privacidade após transferência, 07/12/2026

- **Base/branch:** `neritech/master`, commit anterior `e5044b31`. Foi acrescentado um teste de integração direcionado; nenhuma implementação de produção mudou.
- **Teste:** `aposTransferenciaVeiculoFicaVisivelSomenteAoProprietarioAtualDoPortal` passou 1/1 (método 35,57 s; Maven 44,895 s), em Spring Boot real + PostgreSQL 16/Testcontainers com Flyway V400. Duas contas Portal foram ativadas por convite na mesma empresa. Um administrador transferiu o veículo pelo `PUT /v1/veiculos/{id}`; PostgreSQL confirmou novo proprietário e linha de histórico. O endpoint Portal do novo proprietário retornou o veículo; o vínculo ativo do anterior retornou total 0/lista vazia. A resposta do atual não expôs nome/e-mail ou atributos de histórico antigos.
- **Evidência/matriz:** `evidencias/l3-ct-proj-005-transferencia-privacidade.md`; CT-PROJ-005 `APROVADO`. Totais: **137/168 aplicáveis aprovados, 30 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral continua NO-GO.
- **Ambiente/publicação:** dados somente em Testcontainers; DEV persistente, HML e PRD sem escrita. Próximo commit incluirá o novo teste, relatório, matriz e checkpoint.
- **Próximo controle executável:** CT-PROJ-006 — quilometragem padrão zero não prova medição.


### Continuidade — CT-PROJ-006, quilometragem padrão zero não prova medição, 07/12/2026

- **Base/branch:** `neritech/master`, após `88144195` (CT-PROJ-005). Alterações locais preexistentes de OS, Relatórios, Compras e demais artefatos foram preservadas e excluídas deste lote.
- **Defeito/correção:** a coluna `veiculos.quilometragem_atual` recebe `DEFAULT 0`, mas a projeção Portal tratava esse valor como leitura real e descartava timestamp. `PortalVeiculoService` agora consulta a última medição registrada; sem histórico, apresenta valor legado somente quando positivo e retorna `null` para o zero padrão. Zero registrado explicitamente continua válido.
- **Teste/resultado:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout' '-Dportal.playwright.enabled=true'` passou **1/1, 0 falhas/erros**; método 60,452 s, teste integrado 92,062 s. Spring Boot, Playwright/Chromium, PostgreSQL 16.16/Testcontainers; Flyway validou 45 migrations até V400. DB confirmou veículo sem leitura (zero padrão, nenhum histórico) e zero explicitamente registrado (uma linha `CADASTRO`); API/BFF retornaram null versus zero + timestamp; a UI omitiu km no primeiro e mostrou “0 km” no segundo. Veículo legado positivo permaneceu como “12.345 km”. Captura `evidencias/ui/portal-quilometragem-zero-sem-medicao.png` inspecionada.
- **Aplicabilidade:** 01–07, 09, 11–12, 14, 17–23, 25–27, 30, 32, 36–42 aplicáveis; 08, 10, 13, 15–16, 24, 28–29, 31, 33–35 não aplicáveis a este critério, com justificativa em `evidencias/l3-ct-proj-006-quilometragem-medicao.md`.
- **Matriz/evidência:** CT-PROJ-006 `APROVADO`. Totais: **138/168 critérios aplicáveis aprovados, 29 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral permanece NO-GO.
- **Persistência:** somente PostgreSQL efêmero Testcontainers; nenhuma escrita em DEV persistente, HML ou PRD.
- **Validações:** `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs` passou; `git diff --check` direcionado aos três arquivos de código passou antes da execução. A captura foi conferida visualmente.
- **Próximo controle executável:** CT-PROJ-007 — manutenção recomendada somente se registrada.


### Continuidade — CT-PROJ-007, recomendação de manutenção registrada pela oficina, 07/12/2026

- **Fonte funcional:** a Decisão 07 de `02. Portal do Cliente` registra como aprovada a consulta de recomendações de próximas manutenções registradas pela oficina; `Veículos e histórico` reforça autorização por vínculo e por veículo. Páginas canônicas consultadas em 07/12/2026. Nenhuma nova decisão de produto foi criada.
- **Implementação:** `PortalVeiculoService` projeta `proxima_revisao_km` e `proxima_revisao_data` sob o escopo existente de empresa/cliente. DTO/contrato BFF aceitam valor inteiro não negativo e data ISO válida. “Meus veículos” mostra os valores registrados e omite a linha quando ambos são nulos; não calcula vencimento nem sugere dados inexistentes.
- **Teste/reteste:** o mesmo E2E autenticado usado em CT-PROJ-006 passou **1/1, 0 falhas/erros** após a extensão; método 73,717 s, conjunto Surefire 111,704 s e Maven 2:02 min. Spring Boot, Playwright/Chromium, PostgreSQL 16.16/Testcontainers; 45 migrations validadas (0,041 s), Flyway V400 aplicada (3,058 s). A fixture confirmou 20.000 km + 01/05/2027 na API/BFF/UI; dois veículos sem campos de revisão não exibiram recomendação. O teste também retestou CT-PROJ-006 sem regressão. Captura `evidencias/ui/portal-quilometragem-zero-sem-medicao.png` inspecionada.
- **Validações focadas:** `PortalCliente npm run typecheck`, `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs` e `git diff --check` direcionado passaram. Nenhuma migration ou alteração em ambiente persistente; dados restritos ao Testcontainers.
- **Aplicabilidade:** 01–07, 09, 11–12, 14, 17–23, 25–27, 30, 32, 36–42 aplicáveis; 08, 10, 13, 15–16, 24, 28–29, 31, 33–35 não aplicáveis a este critério, com justificativas em `evidencias/l3-ct-proj-007-manutencao-recomendada.md`.
- **Matriz/evidência:** CT-PROJ-007 `APROVADO`. Totais: **139/168 critérios aplicáveis aprovados, 28 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral permanece NO-GO.
- **Próximo controle executável:** CT-PROJ-008 — DTO exclui comissionado, CPF e observações internas.

### Continuidade — CT-PROJ-008, DTO sem dados internos, 07/12/2026

- **Critério/escopo:** a projeção de veículos não pode expor CPF, observações internas do cliente/veículo ou identificação de funcionário comissionado. O CT avalia API autenticada, BFF e DOM, com os valores sintéticos persistidos no banco de teste.
- **Teste e correção:** a primeira execução falhou porque a chamada API foi posta depois do logout no fim do E2E e recebeu 401 de uma sessão revogada. A chamada foi movida antes do logout, sem mudar código de produção. Reteste do mesmo teste integrado autenticado passou **1/1, 0 falhas/erros**; método 66,216 s, suíte 102,987 s, Maven 1:52 min.
- **Validação:** PostgreSQL 16.16/Testcontainers e Flyway V400 (45 migrations). As consultas confirmaram os quatro canários e a associação do funcionário comissionado ao serviço/OS/veículo. A API direta, o BFF e o DOM não continham os valores nem propriedades privadas. A captura `evidencias/ui/portal-ct-proj-008-dados-internos-ausentes.png` foi inspecionada.
- **Evidência/matriz:** `evidencias/l3-ct-proj-008-dto-privacidade.md`; CT-PROJ-008 `APROVADO`. Totais: **140/168 aplicáveis aprovados, 27 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal continua NO-GO integral.
- **Ambiente e validações:** apenas banco Testcontainers; nenhum dado persistente em DEV/HML/PRD. `node --check` e `git diff --check` focados passaram.
- **Sincronização documental externa:** a tentativa anterior de atualização da página Notion foi rejeitada pela revisão automática por classificar status, SHA e caminhos locais de evidência como saída sensível e citar conflito com instrução anterior de não consultar Notion. Não houve nova tentativa ou caminho alternativo; matriz e checkpoint locais permanecem atualizados.
- **Próximo controle executável:** CT-DOC-001 — filtros de veículo, tipo, período e busca.

### Continuidade — CT-DOC-001, filtros do hub de documentos, 08/12/2026

- **Base/branch:** `neritech/master`, após CT-PROJ-008. Alterações locais de outros módulos e artefatos foram preservadas e ficaram fora deste controle.
- **Critério e escopo:** listagem autorizada com filtros por veículo, tipo, datas e texto de busca; resultados vazios explícitos, filtros inválidos rejeitados, paginação e ações de visualização/download. O hub lê comprovantes de aprovação e eventos reais de entrada/entrega; não cria nem edita documentos.
- **Implementação:** adicionados endpoint de consulta paginada escopado a empresa/cliente/vínculo, contrato normalizado, rotas BFF autenticadas para listagem/PDF e página Documentos com filtros e ações. A consulta valida veículo, tipo e datas e retorna apenas origens permitidas; download revalida sessão e vínculo.
- **Teste/resultado:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout' '-Dportal.playwright.enabled=true'` passou **1/1**, 0 falhas/erros/skips; Playwright/Chromium, Spring Boot e PostgreSQL 16/Testcontainers. Flyway validou 45 migrations e aplicou até V400 no banco efêmero. A jornada cobriu os três tipos de fixture, filtros individuais/combinados, data exata no fuso de negócio, faixa válida sem documentos, busca, vazio, rejeição de tipo/período inválidos, download PDF e isolamento do recibo entre vínculos ativos. Reteste: método 110,6 s; Maven 1 min 55 s. A primeira execução da faixa diária usou por engano a data UTC do JSON; o teste passou a derivar o dia em `America/Sao_Paulo` e o reteste passou, sem defeito funcional.
- **Evidência/matriz:** `evidencias/l3-ct-doc-001-filtros.md`; captura `evidencias/ui/portal-ct-doc-001-filtros.png` inspecionada; PDF capturado como PDF 1.5, uma página, conteúdo extraído. CT-DOC-001 `APROVADO`. Totais: **141/168 critérios aplicáveis aprovados, 26 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral continua NO-GO.
- **Validações focadas:** `PortalCliente npm run typecheck`, build isolado Next de produção dentro do teste, `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs` e `git diff --check` nos arquivos do controle passaram. O diff check global ainda aponta espaços finais nos offsets do PDF de orçamento preexistente e não relacionado; esses arquivos foram preservados.
- **Ambiente:** exclusivamente PostgreSQL efêmero Testcontainers; nenhum dado persistente em DEV/HML/PRD.
- **Próximo controle executável:** CT-DOC-002 — determinar se o PDF entregue preserva a versão original aprovada conforme o requisito D10.

### Continuidade — CT-DOC-002, PDF original da versão publicada, 08/12/2026

- **Base/branch:** `neritech/master`, após o commit CT-DOC-001. Alterações locais de outros módulos e suas evidências foram mantidas fora deste lote.
- **Critério e implementação:** o PDF listado no Portal corresponde à revisão que foi publicada, é armazenado no momento do envio a partir do snapshot canônico persistido e segue imutável. Migration V401 adiciona armazenamento versionado com FK de revisão/proposta/empresa, metadados, tamanho e SHA-256; trigger impede update/delete. O download autenticado transmite os bytes arquivados, sem regenerar documento histórico. O relatório foi ajustado para exibir título e acomodar nomes longos de veículo/cliente.
- **Teste/retste:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout' '-Dportal.playwright.enabled=true'` passou **1/1**, 0 falhas/erros/skips; método 98,20 s, Maven 1:41. PostgreSQL 16/Testcontainers; Flyway aplicou até V401 (46 migrations). Playwright autenticado confirmou listagem e correspondência com o recibo, download PDF via BFF, isolamento entre vínculos, persistência dos mesmos bytes após decisão do cliente, cálculo do hash e rejeição de alteração no banco. Uma inspeção encontrou texto longo cortado no relatório; o JRXML foi corrigido e o mesmo cenário retestado com cabeçalho completo.
- **Evidência/matriz:** `evidencias/l3-ct-doc-002-versao-original.md`; `evidencias/ui/portal-ct-doc-002-versao-original.pdf` é PDF 1.5, 2 páginas A4, 3.905 bytes, SHA-256 `592d9997a51a1f4c361b3e6072701b68f5cf5c26adef83175a64a7cb7b1de565` (artefato regenerado pela jornada direcionada de CT-DOC-006). CT-DOC-002 `APROVADO`. Totais naquele checkpoint: **142/168 critérios aplicáveis aprovados, 25 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). O Portal permanece NO-GO integral.
- **Validações focadas:** `PortalCliente npm run typecheck`, `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs` e `git diff --check` dos arquivos deste controle passaram. A regressão completa não foi repetida; a jornada de integração autenticada cobre as dependências alteradas.
- **Ambiente:** somente PostgreSQL efêmero Testcontainers; sem escrita em DEV persistente, HML ou PRD. Nenhuma credencial/sessão foi versionada.
- **Próximo controle executável:** CT-DOC-003 — arquivo de revisão legada indisponível não pode simular sucesso.

### Continuidade — CT-DOC-003, arquivo legado indisponível, 08/12/2026

- **Critério:** se uma revisão publicada antiga não tiver PDF arquivado, a listagem não oferece um link e a API/BFF não fabricam documento ou indicam download bem-sucedido.
- **Teste:** a mesma jornada autenticada criou no PostgreSQL Testcontainers uma revisão de teste nº 999 copiando o snapshot legado, sem inserir artefato. Consulta verificou zero documentos para essa revisão. A API real e o BFF responderam 404; o BFF não retornou `application/pdf`. A revisão também não apareceu na listagem. Flyway V401; PostgreSQL 16.16/Testcontainers.
- **Resultado:** Playwright/Spring Boot passou **1/1**, 0 falhas/erros/skips; método 96,67 s e Maven 1:44. Nenhum serviço externo ou ambiente HML/PRD foi usado. A jornada também repetiu o download de CT-DOC-002, sem alterar seu resultado.
- **Evidência/matriz:** `evidencias/l3-ct-doc-003-arquivo-legado-indisponivel.md`; CT-DOC-003 `APROVADO`. Totais: **143/168 critérios aplicáveis aprovados, 24 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Homologação integral permanece NO-GO.
- **Próximo controle executável:** CT-DOC-004 — negar dados e arquivos de vínculos/terceiros fora do cliente atual.

### Continuidade — CT-DOC-004, isolamento entre clientes da mesma oficina, 08/12/2026

- **Critério:** a sessão de um cliente não pode listar ou baixar documentos de outro cliente cadastrado na mesma empresa, mesmo quando o artefato existe e pertence à mesma oficina.
- **Fixture e validação:** PostgreSQL 16/Testcontainers criou um segundo cliente sem vínculo Portal, veículo próprio e orçamento publicado por uma credencial interna válida da mesma oficina. A consulta confirmou que existe um PDF não vazio para a revisão desse cliente. Com o vínculo real do cliente original, a listagem omitiu a revisão; BFF e API autenticados retornaram 404 sem MIME PDF. A jornada também repetiu isolamento entre vínculos/oficinas.
- **Teste/resultado:** comando direcionado `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout' '-Dportal.playwright.enabled=true'` passou **1/1**, 0 falhas/erros/skips; método 104,7 s, Maven 1:52. Só Testcontainers; Flyway até V401.
- **Evidência/matriz:** `evidencias/l3-ct-doc-004-isolamento-cliente-terceiro.md`; CT-DOC-004 `APROVADO`. Totais: **144/168 critérios aplicáveis aprovados, 23 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal permanece NO-GO integral.
- **Próximo controle executável:** CT-DOC-005 — negar download de documento após revogação do vínculo.

### Continuidade — CT-DOC-005, download após revogação do vínculo, 08/12/2026

- **Critério:** o arquivo pode ser baixado enquanto o vínculo está ativo e deve deixar de ser acessível imediatamente após revogação, ainda que a sessão da conta continue ativa.
- **Teste/resultado:** Playwright autenticado confirmou 200 e assinatura `%PDF-` antes da revogação. A chamada administrativa real revogou o vínculo; a sessão continuou respondendo 200, enquanto a listagem/mídia e o PDF no BFF/API foram recusados com 403, sem MIME PDF nem bytes PDF. A primeira execução da nova asserção direta usou a credencial anterior ao reset de senha realizado por outro cenário e recebeu 401; o executor passou a usar o cookie HttpOnly da sessão recém-autenticada e o reteste aprovou **1/1**, 0 falhas/erros/skips; método 102,8 s, Maven 1:46.
- **Ambiente/evidência:** PostgreSQL 16/Testcontainers; Flyway V401. `evidencias/l3-ct-doc-005-download-apos-revogacao.md`. CT-DOC-005 `APROVADO`. Totais: **145/168 critérios aplicáveis aprovados, 22 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal continua NO-GO integral.
- **Próximo controle executável:** CT-DOC-006 — MIME, nome do arquivo e hash corretos.

### Continuidade — CT-DOC-006, MIME, nome, tamanho e hash, 08/12/2026

- **Critério:** o arquivo baixado é PDF com nome seguro, MIME correto, tamanho consistente e hash igual ao artefato armazenado para a revisão.
- **Teste/resultado:** BFF autenticado respondeu com `application/pdf`, `attachment; filename="orcamento-versao-{revisaoId}.pdf"`, `no-store` e assinatura `%PDF-`. O teste PostgreSQL confirmou que MIME armazenado é `application/pdf`, o nome do artefato arquivado atende à forma segura com extensão `.pdf`, `tamanho_bytes` coincide com o comprimento do blob e SHA-256 recalculado coincide com o valor guardado. Playwright também confirmou igualdade byte a byte entre arquivo baixado e blob.
- **Execução:** a jornada direcionada passou **1/1**, 0 falhas/erros/skips; método 98,42 s, Maven 1:46, PostgreSQL 16/Testcontainers, Flyway V401. `node --check` e `git diff --check` focados passaram; nenhum ambiente HML/PRD foi usado.
- **Evidência/matriz:** `evidencias/l3-ct-doc-006-mime-nome-hash.md`; CT-DOC-006 `APROVADO`. Totais: **146/168 critérios aplicáveis aprovados, 21 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). Portal continua NO-GO integral.
- **Próximo controle executável:** CT-DOC-007 — recibo financeiro somente após pagamento efetivamente registrado.

### Continuidade — CT-DOC-007, comprovantes financeiros fora do escopo, 08/12/2026

- **Aplicabilidade:** REC-PORT-07 e o contrato do hub autorizam PDF de orçamento publicado, recibo de decisão de aprovação e comprovantes reais de entrada/entrega. A tela não oferece contas a receber, quitações nem comprovantes financeiros. Incluir fluxo financeiro não é dependência necessária do hub e expandiria o escopo.
- **Verificação de contrato:** `PortalDocumentoService` tem allowlist apenas para `ORCAMENTO_PUBLICADO`, `COMPROVANTE_APROVACAO`, `COMPROVANTE_ENTRADA` e `COMPROVANTE_ENTREGA`; não existe origem financeira na listagem ou rota de download do Portal.
- **Resultado:** CT-DOC-007 marcado **NÃO APLICÁVEL**, com justificativa em `evidencias/l3-ct-doc-007-na-financeiro-fora-do-escopo.md`. Após essa decisão, o total aplicável passa de 168 para 167; permanecem **146 aprovados, 20 pendentes, 1 bloqueado, 3 não aplicáveis e 0 reprovados** (170 controles).
- **Próximo controle executável:** CT-DOC-008 — recibos de entrada/entrega usam dados locais e não globais.

### Continuidade — CT-DOC-008, recibos de entrada/entrega sem dados globais, 08/12/2026

- **Critério:** os PDFs de recepção e entrega incluem somente a oficina, o evento físico e o veículo autorizados, sem observações privadas ou dados de outra empresa.
- **Teste direcionado de entrada:** `PortalConviteIntegrationTest#comprovanteEntradaPdfExigeEventoRealEVinculoAoVeiculo` passou **1/1**, 0 falhas/erros/skips; método 38,57 s, Maven 47,644 s. Em PostgreSQL 16/Testcontainers e Flyway V401, inseriu canários no nome de outra empresa e no veículo externo. O PDF extraído identificou o evento real da oficina autorizada e não continha nenhum canário, observação privada ou data prevista. Evento inexistente/veículo não vinculado/outra empresa sem acesso e ausência de sessão foram recusados.
- **Evidências reutilizadas para entrega:** CT-PAT-030 e CT-PAT-031 já comprovaram entrega física válida e extração de PDF Jasper sem nome/marca/modelo de outra empresa. `PortalCustodiaService`, controller e templates não foram alterados desde esses testes; as evidências seguem válidas.
- **Resultado/matriz:** `evidencias/l3-ct-doc-008-recibos-sem-dados-globais.md`; CT-DOC-008 `APROVADO`. Totais: **147/167 critérios aplicáveis aprovados, 19 pendentes, 1 bloqueado, 3 não aplicáveis e 0 reprovados** (170 controles). Portal ainda NO-GO integral.
- **Próximo controle executável:** CT-NOT-001 — evento de notificação só fica disponível após commit.

### Continuidade — CT-NOT-001, evento de notificação após commit, 08/12/2026

- **Base/branch:** commit `cf7bbc0f` em `neritech/master`; as alterações locais de outros módulos e artefatos continuam preservadas e fora deste lote.
- **Critério e cobertura:** o registro cifrado no outbox participa da transação de negócio. Enquanto a transação ainda está aberta, uma transação independente não pode reservar nem enviar o evento; após commit, o dispatcher pode enviá-lo e persistir o resultado aceito.
- **Teste/resultado:** `bash scripts/dev/test-backend.sh '-Dtest=PortalOutboxDispatcherIntegrationTest#eventoSoFicaDisponivelParaDespachoDepoisDoCommit'` passou 1/1, 0 falhas/erros/ignorados. Spring Boot + PostgreSQL 16.16/Testcontainers; Flyway validou/aplicou 46 migrations até V401 em 2,874 s. A execução completa de teste levou 32,82 s; Maven 37,462 s. Antes do commit o dispatcher independente não viu o evento e o SMTP de loopback não recebeu mensagem; após o commit, o mesmo evento foi enviado e a linha persistiu `ENVIADA` com `processada_em`. Nenhuma mensagem real foi enviada.
- **Evidência/matriz:** `evidencias/l3-ct-not-001-evento-apos-commit.md`; CT-NOT-001 `APROVADO`. Totais agora: **148/167 aplicáveis aprovados (88,6%), 18 pendentes, 1 bloqueado, 3 não aplicáveis e 0 reprovados** (170 controles). Portal ainda NO-GO integral.
- **Aplicabilidade:** seções 01–07, 18–21, 23, 26, 34 e 36–42 aplicáveis; 08–17, 22, 24–25, 27–33 e 35 não aplicáveis a este controle, com justificativa na evidência.
- **Próximo controle executável:** CT-NOT-002 — retry não duplica o evento ou mensagem.

### Reavaliação normativa — CT-DOC-007, comprovantes financeiros aprovados no piloto, 08/12/2026

- **Fonte de decisão:** a página canônica `02. Portal do Cliente`, Decisão 10, consultada novamente nesta retomada, aprova comprovantes de pagamento efetivamente emitidos/disponibilizados via Financeiro / Contas a pagar e receber. Notas fiscais e boletos permanecem futuros.
- **Divergência corrigida:** a classificação anterior N/A de CT-DOC-007 partiu da allowlist AS-IS do hub e conflitou com a Decisão 10. A evidência histórica permanece intacta; a matriz atual agora marca CT-DOC-007 `PENDENTE` até validar origem, vínculo cliente/empresa, publicação e autorização de leitura.
- **AS-IS adicional:** o hub consulta quatro tipos e não conecta comprovante financeiro; há endpoint Jasper de comprovante no backend compartilhado, mas ainda não há evidência de autorização externa e associação correta. Não foi implementada exposição ou geração pelo Portal.
- **Totais recalculados:** **148/168 controles aplicáveis aprovados (88,1%), 19 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles). O NO-GO integral permanece.
- **Evidência atual:** `evidencias/l3-ct-doc-007-reevaluacao-comprovantes-financeiros.md`; a nota `l3-ct-doc-007-na-financeiro-fora-do-escopo.md` foi preservada como histórico do entendimento anterior.
- **Próximo passo funcional:** verificar a autorização e o vínculo dos comprovantes na origem Financeiro antes de implementar a leitura Portal. Continuar também os controles independentes CT-NOT-002 e a matriz de adoção DS.


### Continuidade — CT-DOC-007 + Design System DS-09 + CT-NOT-002, 08/12/2026

- **CT-DOC-007:** implementado comprovante financeiro dedicado, listado e emitido apenas para pagamento `CONFIRMADO` que pertença à empresa/cliente do vínculo. O teste de integração passou 1/1 com negativa para pagamento pendente, outro cliente, outra oficina/vínculo e ausência de autenticação; confirmou título, cliente, método e valor no PDF, sem observação interna ou conta bancária. Corrigido clipping de título/valor no JRXML. Evidência: `evidencias/l3-ct-doc-007-comprovante-financeiro-isolado.md`. Status `APROVADO`.
- **DS-09:** migrados 23 arquivos TSX para `@tabler/icons-react`, incluindo autenticação, telas oficiais, formulários e detalhes. `lucide-react` removido do package/lock. Typecheck e build de produção passaram. Evidência: `evidencias/ds-09-tabler-icons.md`. A revisão visual semântica de todos os ícones ainda está pendente.
- **CT-NOT-002:** adicionada integração com SMTP local que força falha 451 antes de aceitar a primeira mensagem; a nova tentativa preservou o Message-ID idempotente e aceitou exatamente uma mensagem; reprocessamento subsequente não duplicou. 1/1 passou, método 35,06 s, Maven 40,586 s, PostgreSQL Testcontainers 16.16/Flyway V401. Nenhum e-mail real enviado. Evidência: `evidencias/l3-ct-not-002-retry-idempotente.md`. Status `APROVADO`.
- **Totais atuais:** 150/168 CT aplicáveis `APROVADO` (89,3%), 17 pendentes, 1 bloqueado, 2 N/A, 0 reprovados. 34/44 requisitos integralmente demonstrados (77,3%); RF 18/21, RN 16/19, RNF 0/4. Nenhuma tela está integralmente homologada.
- **Matriz por tela:** `matriz-acompanhamento-telas.csv`; **diagnóstico calculado:** `diagnostico-inicial-2026-12-08.md`. A métrica por tela usa requisitos e CT diretamente associados, não distribui tags amplas entre telas.
- **Validações:** `PortalCliente npm run typecheck` e `npm run build` passaram após a migração DS-09. Testes direcionados CT-DOC-007 e CT-NOT-002 passaram. O próximo controle independente é CT-NOT-003; depois ficam CT-NOT-004 a 008, CT-UI e CT-OPS. CT-SEC-006 permanece bloqueado por falta de proxy/configuração HML no workspace DEV.
- **Ambientes:** somente PostgreSQL efêmero Testcontainers nos testes. Não foram executadas migrations/escritas em DEV persistente nem acessados HML/PRD.


### Continuidade — CT-NOT-003, destinatário do aviso, 08/12/2026

- **Evidência reaproveitada:** `evidencias/l2-ct-id-025-aviso-email-anterior.md` já comprova que o aviso de segurança foi dirigido ao e-mail anterior, que o novo endereço está no corpo e que token não é incluído. O código do dispatcher e o método de teste que exerce esse caminho não mudaram.
- **Regressão relevante após alterar o fixture SMTP:** `bash scripts/dev/test-backend.sh '-Dtest=PortalOutboxDispatcherIntegrationTest'` passou **3/3**, 0 falhas/erros/ignorados, Maven 38,553 s, PostgreSQL Testcontainers 16.16/Flyway V401. A suíte percorreu aviso/destinatário, retry transitório com Message-ID estável e envio só após commit.
- **Status:** CT-NOT-003 `APROVADO`; evidência complementar `evidencias/l3-ct-not-003-destinatario-correto.md`. O SMTP é apenas loopback de teste; entrega externa não foi inferida.
- **Totais:** 151/168 aplicáveis aprovados (89,9%), 16 pendentes, 1 bloqueado, 2 N/A. Requisitos integralmente demonstrados seguem 34/44; notificações continuam parcialmente pendentes.
- **Próximo:** CT-NOT-004 — falha SMTP não deve marcar evento como entregue; cobrir esgotamento de retries e status persistido.


### Reclassificação objetiva — CT-NOT-004, 08/12/2026

- O teste do CT-NOT-002 já verificou falha SMTP 451: estado `PENDENTE`, `tentativas=1`, `ultimo_erro_codigo=SMTP_FALHA`, sem mensagem aceita; somente a tentativa subsequente aceita persistiu `ENVIADA`. Essa evidência atende integralmente CT-NOT-004, então a matriz foi atualizada sem duplicar execução. Fonte: `evidencias/l3-ct-not-002-retry-idempotente.md`.
- **Totais recalculados:** 152/168 aplicáveis aprovados (90,5%), 15 pendentes, 1 bloqueado, 2 N/A; RF 19/21, RN 17/19, RNF 0/4 plenamente demonstrados (36/44 no total).
- **Pendências notificações:** CT-NOT-005 a CT-NOT-008. CT-NOT-004 passa a `APROVADO`. O próximo controle executável é CT-NOT-005 (preferência operacional).


### Continuidade — Minha conta / preferências operacionais e validação DEV, 08/12/2026

- **Base/branch:** `b84ab38d` em `neritech/master`; arquivos não relacionados do checkout permaneceram fora deste lote. Mudanças funcionais: `GET/PATCH /v1/portal/preferencias`, migration `V402__preferencias_operacionais_portal.sql`, BFF autenticado, seção de preferências em Minha conta e testes direcionados.
- **CT-NOT-005:** CRUD de dez preferências operacionais PORTAL/EMAIL implementado por conta, versionado, auditado e restrito ao contrato. `PortalPreferenciasIntegrationTest` passou **3/3** em PostgreSQL 16.16/Testcontainers/Flyway V402. Playwright com convite/ativação/login reais passou **1/1** (método 43,10 s; Maven 52,505 s), persistindo opção alterada e confirmando BFF `no-store`, dez combinações, ausência de configuração de segurança e viewport 390 px sem overflow.
- **Limite de aceitação CT-NOT-005:** segue `PENDENTE` porque o backend não tem produtor/consumidor operacional ligado às preferências para agendamento, orçamento, serviço, retirada e manutenção. Implementação de tela/API/persistência não prova que as mensagens entregues obedecem às opções.
- **CT-NOT-006:** `APROVADO`; `PortalOutboxDispatcherIntegrationTest` passou **4/4**. Mesmo com as dez opções operacionais falsas, o aviso de segurança foi enviado pelo SMTP local, com destinatário confirmado, token ausente e outbox persistida `ENVIADA`. Nenhum e-mail externo foi enviado.
- **Interfaces/evidências:** capturas reais revisadas: `evidencias/ui/portal-preferencias-operacionais-real.png` e `evidencias/ui/portal-preferencias-operacionais-mobile-390.png`; a segunda não teve overflow, mas mostra apenas parte da navegação mobile. CT-UI-005 recebeu a observação complementar e permanece pendente (320/768/1440, navegação e componentes ainda sem gate completo). `npm run typecheck` e `npm run build` do Portal passaram após a implementação; `node --check` e `git diff --check` passaram após o último ajuste do smoke.
- **DEV persistente:** backup validado por `pg_restore --list`; Flyway validou 47 migrations e aplicou V387–V402 até versão 402. `nerisys/public`, PostgreSQL 16.16, tabela de preferências com cinco constraints e zero registros de teste. API e Angular health `200`; API e BFF de preferências sem sessão responderam `401`. A inicialização Flyway foi idempotente no segundo start.
- **Serviços:** DEV API `:8080`, Angular `:4200` e Portal Next `:3001` mantidos em sessões ativas do executor. O Cloud Environment está conectado, mas não lista portais de preview; nenhum preview foi aberto nem configuração Cloud alterada.
- **Eficiência/ocorrências:** uma chamada inicial do script de testes passou as propriedades Maven como argumento único e iniciou parte da suíte ampla; foi interrompida ao detectar o formato incorreto antes do fim. Nenhuma evidência dessa execução foi considerada. O teste focado subsequente usou argumentos separados e passou. A primeira execução focada encontrou Chromium empacotado ausente; o smoke foi ajustado para reutilizar `/usr/bin/chromium` já instalado, sem instalar browser, e passou na retentativa. A captura final usa Next `start` para retirar o overlay de desenvolvimento.
- **Matriz após o lote:** 153/168 controles aplicáveis aprovados (91,1%), 14 pendentes, 1 bloqueado, 2 N/A, 0 reprovados. RF/RN 36/40 (90,0%), RN 17/19 (89,5%), RNF 0/4. Minha conta 14/17 CT diretos (82,4%); DS 8/128 (6,3%); telas integralmente homologadas 0/7. CT-NOT-007/008, CT-UI e CT-OPS seguem pendentes; CT-SEC-006 continua bloqueado pela ausência de proxy HML no ambiente DEV.
- **Próximo controle:** CT-NOT-007 — provar como revogação de vínculo afeta visibilidade/entrega em escopo global, mantendo a conta global separada dos vínculos. CT-NOT-008 requer controle independente de que operações do perfil não alterem o cadastro comercial.

### Continuidade — reconciliação CT-NOT-007/008, 08/12/2026

- **CT-NOT-007 permanece PENDENTE:** inspeção do Portal confirmou que não existe rota/feed de notificações operacionais nem produtor por vínculo. O `PortalOutboxDispatcher` só reserva `ALERTA_EMAIL_ALTERADO_PORTAL` (aviso essencial de segurança, sem vínculo); os cinco pares de preferência ainda não são consumidos por produtores operacionais. Reutilizadas como evidência adjacente as provas aprovadas de que revogar um vínculo bloqueia documentos e mídia sem encerrar a sessão da conta (`CT-DOC-005`, `CT-PAT-024`). Elas não demonstram ocultação de notificação.
- **Risco de implementação evitado:** não revogar a conta global nem ocultar notificações de outros vínculos ativos para satisfazer um controle sem feed/eventos definidos. A evidência `evidencias/l3-ct-not-007-revogacao-sem-pipeline.md` registra a lacuna e o teste necessário quando a superfície operacional existir.
- **CT-NOT-008 aprovado:** teste direcionado `PortalConviteIntegrationTest#alterarEmailPortalNaoAlteraEmailDoCadastroComercial` passou **1/1**, 0 falhas/erros/skips; método 38,71 s; Maven 49,399 s. PostgreSQL Testcontainers 16.16 validou as 47 migrations até V402. O teste confirmou antes/depois que só `contas_portal.email_normalizado` muda; `cliente.email` fica igual, a nova identidade autentica e mantém o vínculo `ATIVO`. Playwright do formulário de troca de e-mail é evidência reutilizada de `evidencias/l1-ct-id-022-026-alteracao-email.md`, pois UI/serviço de produção não foram alterados.
- **Eficiência/ocorrência:** o método E2E amplo `playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` não retornou resultado após quase oito minutos e consumiu CPU sem progresso observável. Somente os processos isolados desse teste foram encerrados (exit 137); nenhum resultado parcial foi utilizado. O teste mais focado acima concluiu em 49,399 s e fornece a prova nova exigida; não repetiremos o cenário amplo para este mesmo critério.
- **Matriz recalculada:** 154/168 critérios aplicáveis `APROVADO` (91,7%), 13 `PENDENTE`, 1 `BLOQUEADO`, 2 `NÃO APLICÁVEL` e 0 `REPROVADO`; 170 CT preservados. Minha conta: 15/17 CT diretos (88,2%). Requisitos e DS sem mudança: RF/RN 36/40 (90,0%); RN 17/19 (89,5%); RNF 0/4; Design System 8/128 (6,3%); telas integralmente homologadas 0/7. `matriz-rastreabilidade.csv` e `matriz-acompanhamento-telas.csv` atualizadas.
- **Próximos controles:** CT-NOT-005 e CT-NOT-007 continuam pendentes pela ausência de fluxo/feed operacional. CT-UI-005 segue como próximo controle independente executável; o gate de 320/768/1440, affordance da navegação mobile e biblioteca shadcn/ui ainda precisa ser resolvido sem ampliar os critérios.

### Continuidade — tentativa delimitada de CT-UI-005, 08/12/2026

- **Resultado:** CT-UI-005 permanece `PENDENTE`. A captura autenticada existente a 390 px mostra três dos sete destinos inicialmente visíveis, enquanto os sete links continuam no DOM e o documento não tem overflow horizontal. Isso não comprova como o restante da navegação se comporta ao toque/teclado.
- **Tentativa delimitada:** três execuções do smoke de preferências foram usadas para avaliar uma affordance experimental por setas. As duas primeiras falharam ao tentar trazer o link final para o viewport; a terceira falhou porque o botão esperado não foi renderizado (Surefire: 1 teste, 1 falha, 0 erros, 0 ignorados; 44,37 s no total, 12,71 s no método). O experimento não foi validado e foi revertido. Não classificar o resultado como reprovação da navegação nativa, pois o gesto de scroll ainda não foi exercitado.
- **Preservação:** nenhum código de produção nem o smoke experimental permanece alterado por este lote. Arquivos de outras frentes no checkout foram preservados sem staging. A evidência completa está em `evidencias/l3-ct-ui-005-navegacao-mobile-pendente.md` e a matriz recebeu o status correto.
- **Totais permanecem:** 154/168 aplicáveis `APROVADO` (91,7%), 13 `PENDENTE`, 1 `BLOQUEADO`, 2 `NÃO APLICÁVEL`, 0 `REPROVADO`; 170 controles. RF/RN 36/40 (90,0%), RN 17/19 (89,5%), RNF 0/4; DS 8/128 (6,3%); telas integralmente homologadas 0/7. Homologação geral continua NO-GO.
- **Próximo controle independente:** mapear a evidência de teclado/foco de `CT-QA-006` contra o escopo mais amplo de `CT-UI-006` e verificar os controles de estados da interface existentes, sem repetir a execução do CT-UI-005. Retomar CT-UI-005 apenas após diagnóstico novo do layout e critérios DS-10/DS-11.

### Continuidade — CT-UI-001 e teclado do shell, 08/12/2026

- **Teste direcionado novo:** o smoke real de preferências foi ampliado para provar um controle independente: os sete destinos do shell via Tab, foco `:focus-visible`, Enter e `aria-current=page`. Execução passou 1/1 (método 41,26 s; Maven 45,339 s), com sessão Portal real, Spring Boot, PostgreSQL 16.16/Testcontainers e Flyway até V402. `node --check` e `git diff --check` passaram.
- **CT-UI-001 APROVADO:** exatamente os sete destinos aprovados responderam a teclado e abriram as rotas esperadas. Revisão estática confirmou a base configurada shadcn/ui New York/Slate/CSS variables/Tabler, o Button do catálogo usado no shell e links Next semânticos para navegação. Evidência `evidencias/l3-ct-ui-001-rotas-teclado.md`.
- **CT-UI-006 continua PENDENTE:** a prova nova cobre o shell, enquanto CT-QA-006 cobre login/foco dos campos de acesso e dois conteúdos em reflow. Faltam controles internos, formulários, tabelas e overlays das telas e interfaces auxiliares. Nenhuma auditoria WCAG completa foi alegada.
- **CT-UI-005 continua PENDENTE:** screenshot mobile revisto após a execução mantém apenas três destinos visíveis no enquadramento inicial. Foi provada navegação por teclado a 1440 px, não o gesto de toque/rolagem horizontal em mobile; os viewports contratuais 320/768/1440 e o gate de componentes por tela continuam pendentes. As três tentativas anteriores da affordance por setas estão documentadas separadamente; não foram repetidas.
- **Matriz recalculada:** 155/168 critérios aplicáveis `APROVADO` (92,3%), 12 `PENDENTE`, 1 `BLOQUEADO`, 2 `NÃO APLICÁVEL`, 0 `REPROVADO`; 170 CT. RF/RN 36/40, RN 17/19, RNF 0/4; DS 8/128 (6,3%); telas integralmente homologadas 0/7. Estado geral continua NO-GO.
- **Próximo lote:** inventariar interações internas de cada tela para CT-UI-006 e CT-UI-008 e avaliar o próximo controle independente com evidência reaproveitável. CT-UI-005 não será repetido até existir hipótese de layout nova e assertiva.

### Continuidade — CT-UI-005 responsividade/toque, 08/12/2026

- **Critério reconciliado:** CT-UI-005 agora mede exclusivamente reflow das sete rotas a 320/768/1440 px e acesso por toque ao destino final no menu móvel. A adoção shadcn/ui por tela fica rastreada na matriz DS-12×8, sem duplicar decisão em dois controles.
- **Resultado APROVADO:** Playwright autenticado carregou as sete rotas em 21 combinações rota/largura, aguardou heading e fim de loading, confirmou `aria-current=page` e mediu `document/body.scrollWidth <= viewport`. Em 320 px, eventos de toque Chromium rolaram nativamente a faixa horizontal, revelaram Minha conta e ativaram `/conta`.
- **Validação final/reteste de captura:** 1/1 passou, método 49,27 s, Maven 53,830 s, PostgreSQL 16.16/Testcontainers, Flyway V402. O primeiro sucesso usou viewport móvel ao salvar a captura desktop; corrigido o tamanho antes da captura, o cenário completo foi retestado e passou. Capturas 320, 320 com nav rolada, 768 e 1440 px revisadas.
- **Histórico de eficiência:** limite de três execuções da hipótese de setas documentado; o código experimental foi removido. A verificação atual usa o comportamento nativo aprovado pelo contrato, sem setas artificiais.
- **Matriz:** 156/168 critérios aplicáveis `APROVADO` (92,9%), 11 `PENDENTE`, 1 `BLOQUEADO`, 2 `NÃO APLICÁVEL`, 0 `REPROVADO`; 170 CT. RF/RN 36/40, RN 17/19, RNF 0/4; Design System 8/128 (6,3%); telas integralmente homologadas 0/7. NO-GO integral.
- **Pendências próximas:** CT-UI-006 teclado/foco nos controles internos; CT-UI-007 contraste/zoom; CT-UI-008 estados de dados; DS-12 componentes shadcn/ui por tela e demais decisões visuais. Evidência `evidencias/l3-ct-ui-005-navegacao-mobile.md`.

### Continuidade — comportamento de temas DS-16 no Portal, 08/12/2026

- **Teste direcionado:** o Playwright autenticado validou Sistema, Claro e Escuro em Minha conta. O modo Sistema respondeu a Claro/Escuro simulado; as escolhas manuais ignoraram a mudança do SO e persistiram após reload. Execução 1/1 (método 43,01 s; Maven 48,306 s), Testcontainers PostgreSQL 16.16 e Flyway V402.
- **Revisão visual:** capturas de Minha conta em Escuro manual desktop e Sistema/Escuro mobile 390 px revisadas. A revisão confirma a aplicação do tema Slate escuro no conteúdo visível, mas não mede contraste nem homologa todas as telas.
- **Escopo:** comportamento DS-16 provado parcialmente; nenhum critério adicional foi aprovado por inferência. DS-16/16.1 e CT-UI-007 continuam pendentes até auditoria de contraste/foco, zoom/reflow e componentes nas telas; DS permanece 8/128 (6,3%). Evidência `evidencias/l3-ds16-temas-preferencia-parcial.md`.
- **Totais gerais inalterados:** 155/168 CT aplicáveis aprovados (92,3%), 12 pendentes, 1 bloqueado, 2 N/A, 0 reprovados; 170 CT. 0/7 telas integralmente homologadas; NO-GO.
- **Próxima etapa:** mapear a matriz Slate Premium normativa para superfícies, textos, controles e estados de cada rota; avaliar pares de contraste reais e foco nos temas; priorizar componentes fora da Minha conta sem repetir o teste de preferência já aprovado.

### Continuidade — CT-UI-006, foco de teclado e atalho de conteúdo, 08/12/2026

- **Fontes aplicadas:** skill local `$neritech-portal` v2.0; contrato oficial DS-13/14 e biblioteca de acessibilidade consultados no Notion; guias locais do Next.js 16 para acessibilidade e `Link`. A skill `$neritech-design` não está instalada nem disponível no executor; a decisão visual foi derivada do contrato DS normativo, sem inventar uma skill substituta.
- **Implementação incremental:** o shell passou a oferecer “Pular para o conteúdo principal”; `<main>` recebe foco após ativação por Enter. O estilo usa tokens do Design System e desativa a transição com `prefers-reduced-motion`.
- **Teste direcionado:** `node --check FrontEnd/playwright/portal-preferencias-real-smoke.cjs` e `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightClienteAlteraPreferenciaOperacionalComAutenticacaoReal'` passaram. 1/1, 0 falhas/erros/skips; método 46,06 s; Maven 49,752 s; PostgreSQL 16.16/Testcontainers; 47 migrations validadas, até V402. O login foi real; não foram usados dados de HML/PRD.
- **Evidência:** `evidencias/l3-ct-ui-006-teclado-foco-parcial.md` registra o primeiro Tab no skip link, ativação com Enter e a sequência com foco visível dos controles presentes nas sete rotas a 1440 px. `npm run typecheck` e `npm run build` já haviam passado após a mudança de produção; `git diff --check` passou.
- **Limite/status:** CT-UI-006 permanece `PENDENTE`: o fixture não contém tabelas/listas preenchidas, diálogos/drawers nem o conjunto completo de interfaces auxiliares; não houve auditoria de leitor de tela ou WCAG completa. Uma tentativa de expandir o scan às larguras 320/768 px foi cancelada antes de qualquer resultado; ela foi excluída da evidência e o smoke foi mantido no escopo comprovado.
- **42 seções:** aplicáveis neste lote: 01, 03, 04 (reuso do DEV), 06–07 (inventário/trace), 22, 27, 29–32 e 36–42. Não aplicáveis ao escopo desta correção de navegação: 08–21, 23–26 e 33–35 (regras de negócio, CRUD, tabelas/integrações, APIs, banco, segurança por recurso, performance e relatórios não foram alterados). A aplicabilidade é deste lote, não da homologação integral do Portal.
- **Totais inalterados:** 156/168 CT aplicáveis `APROVADO` (92,9%), 11 `PENDENTE`, 1 `BLOQUEADO`, 2 `NÃO APLICÁVEL`, 0 `REPROVADO`, 170 controles. RF/RN 36/40 (90,0%), RN 17/19 (89,5%), RNF 0/4; Design System 8/128 (6,3%); 0/7 telas integralmente homologadas. Estado integral: NO-GO.
- **Próximo passo retomável:** seguir com CT-UI-007 (zoom/reflow e contraste real por token/estado), reutilizando CT-QA-006 onde os viewports e conteúdos forem equivalentes; depois mapear estados e overlays de CT-UI-008. Expandir CT-UI-006 quando fixtures de estados preenchidos e overlays estiverem disponíveis, sem repetir a passagem já aprovada do shell.

### Continuidade — Início, resumos autenticados, contato e contraste — 08/12/2026

- **Retomada:** branch `neritech/master`, base local `e28a319a`; fetch confirmou `origin/neritech/master` em `0761dd41` antes do lote (32 commits locais à frente). Alterações alheias do checkout ficaram fora do stage. Skills locais `$neritech-portal` v2.0.0 e `$neritech-design` v1.1.0 aplicadas. Inventário da disponibilidade e fontes das competências complementares em `evidencias/competencias-disponibilidade.md` e `evidencias/uso-competencias.csv`.
- **Implementação:** Início busca, em paralelo, veículos, próximos compromissos, serviços em andamento e orçamentos aguardando resposta pelos BFFs autenticados, escopados pelo vínculo atual e sem cache. Inclui quatro atalhos e o telefone de contato da oficina já fornecido pela sessão. Estado `401`, falhas por cartão e valores vazios não são substituídos por dados fictícios. O número só vira link `tel:` se estiver em formato permitido e contiver de 8 a 15 dígitos. Corrigido valor do veículo em tema escuro; filtros de Orçamentos agora usam tokens DS para rótulo, superfície, texto, placeholder, borda e foco.
- **Requisito / reconciliação:** `RF-PORT-INI-001` tem oito cláusulas explícitas. Saudação, veículo, serviço em andamento, próximos compromissos, orçamento pendente, atalhos e contato estão comprovados; **“último serviço” continua sem fonte/endpoint público autorizado** (a API atual lista apenas serviços em andamento). Cobertura de conteúdo do Início = **7/8 (87,5%)**. Requisitos integralmente demonstrados, reavaliados conservadoramente: **35/40 RF/RN (87,5%) e 35/44 incluindo RNF (79,5%)**. CT-PROJ-001 permanece aprovado pelo objetivo estreito de igualdade da contagem/listagem; nenhuma aprovação parcial foi inferida. Arquivos: `evidencias/rf-port-ini-001-itens.csv`, `matriz-acompanhamento-telas.csv` e `matriz-rastreabilidade.csv`.
- **Teste e duração:** `npm run typecheck`, `npm run build` (Next 16.4.3), `node --check FrontEnd/playwright/portal-preferencias-real-smoke.cjs` e `git diff --check` passaram. Playwright autenticado real, por `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightClienteAlteraPreferenciaOperacionalComAutenticacaoReal'`: **1/1**, 0 falhas/erros/skips; método 49,39 s; Maven 53,082 s. PostgreSQL 16.16 efêmero/Testcontainers; Flyway validou 47 migrations e aplicou até V402. Fixture incluiu somente telefone sintético. Sem HML/PRD.
- **O que o smoke comprovou:** quatro valores de resumo contra os BFFs autenticados; quatro atalhos; telefone vindo da oficina selecionada e destino `tel:`; contraste do contato em claro/escuro; superfície de busca e status de Orçamentos em tema escuro; navegação nas sete rotas e foco visível a 1440 px; 21 combinações rota/largura em tema claro (320/768/1440) sem overflow; captura das sete rotas em claro e escuro a 1440 px. O escopo do smoke não cobre todos os estados, todos os pares de contraste, leitores de tela, forced-colors ou zoom 200%.
- **Capturas:** 15 arquivos `evidencias/ui/portal-screen-{login,inicio,agendamentos,veiculos,servicos,orcamentos,documentos,conta}-{light,dark}-1440.png` (login apenas claro). Foram inspecionadas individualmente as duas capturas de Início e a captura escura de Orçamentos; sheets claros/escuros das demais rotas foram revistos no mesmo lote. Capturas são sanitizadas e DEV.
- **Aplicabilidade de 42 seções:** seção por seção em `evidencias/aplicabilidade-l4-42-secoes.csv`; aplicáveis plenamente/parcialmente conforme foco em sessão BFF, leitura, UI, responsividade, acessibilidade, Playwright e evidências. CRUD, regras transacionais, módulos de domínio, migrations de produto, permissões de cargos, integrações de envio e exportações não foram alterados; justificativas detalhadas no CSV.
- **Totais homologação:** 156/168 CT aplicáveis aprovados (92,9%), 11 pendentes, 1 bloqueado, 2 N/A e 0 reprovados — sem mudança de status CT; 170 casos preservados. Design System 8/128 (6,3%); `CT-UI-006/007/008` permanecem pendentes; tela integralmente homologada 0/7. Parecer Portal continua **NO-GO**.
- **Próxima atividade:** investigar a origem de dados autorizada para último serviço no SaaS e no contrato oficial; se não existir, projetar endpoint Portal somente com escopo ativo/cliente e testes de isolamento antes de concluir a oitava cláusula. Em paralelo, seguir o reteste restante de CT-UI-007 (estados/zoom) sem repetir pares já medidos.

### Continuidade — contraste por tema e reflow com veículo persistido, 08/12/2026

- **Fontes:** `$neritech-portal` v2.0 local e contrato oficial DS-04/DS-16.1 consultado no Notion. `$neritech-design` não está instalado/disponível; nenhuma orientação foi inventada. O DS normativo define text-secondary #94A3B8 e links/ações terciárias #60A5FA para superfícies escuras validadas.
- **Achados objetivos:** cálculo sRGB e leitura de CSS encontraram textos auxiliares e descrições de veículo abaixo de 4,5:1, mais cores de busca/link que não respeitavam a matriz escura. O smoke passou a calcular contraste a partir dos estilos renderizados, inclui opacidade efetiva e testa login, contexto da oficina, busca e cartão em claro/escuro.
- **Correções:** tokens semânticos substituíram cinzas de baixo contraste em ajuda, placeholder, contexto e conteúdo do veículo; foi explicitada opacidade 1 para placeholders; o link do cartão usa alias funcional claro/escuro. A captura `evidencias/ui/portal-preferencias-operacionais-real-veiculos-dark.png` foi revisada.
- **Cálculos verificados:** pares exercitados passaram 4,5:1: ajuda do login 7,31; placeholder claro 4,76; contexto em canvas claro 6,92; veículo claro 7,58; link claro 6,70; veículo escuro 5,71; link escuro 5,75; placeholder escuro 5,71. CT-UI-007 continua `PENDENTE`; há outros componentes e estados ainda sem medição.
- **Defeito de reflow encontrado/corrigido:** ao adicionar um veículo persistido no fixture, uma execução detectou `/veiculos` com 352 px de largura em viewport de 320 px. Cartão flex horizontal foi adaptado para grade mobile até 520 px. O reteste final percorreu 21 pares rota/largura sem overflow e confirmou navegação por toque; CT-UI-005 permanece `APROVADO` com essa evidência ampliada.
- **Teste/build finais:** `node --check`, `npm run build` (TypeScript compilado com sucesso) e Playwright autenticado passaram; 1/1, método 47,58 s, Maven 51,056 s; PostgreSQL 16.16/Testcontainers, 47 migrations até V402. Nenhum ambiente HML/PRD foi utilizado.
- **CT-UI-006:** a mesma execução percorreu os controles visíveis em 1440 px e agora inclui uma linha sintética de veículo; continua `PENDENTE` para estados completos das outras telas, overlays e interfaces auxiliares. Ampliação separada para teclado em 320/768 px foi cancelada antes do resultado e permanece excluída.
- **42 seções:** aplicáveis ao lote: 01–07, 22, 27–32 e 36–42. Não aplicáveis à correção de contraste/reflow: 08–21 (regras/CRUD/integrações de domínio), 23–26 (segurança por recurso/tenant/LGPD não alterada) e 33–35 (performance, integrações externas e relatórios). Aplicabilidade restrita a este lote.
- **Totais inalterados:** 156/168 CT aplicáveis `APROVADO` (92,9%), 11 `PENDENTE`, 1 `BLOQUEADO`, 2 `NÃO APLICÁVEL`, 0 `REPROVADO`; 170 CT. RF/RN 36/40 (90,0%), RN 17/19 (89,5%), RNF 0/4; Design System 8/128 (6,3%); 0/7 telas homologadas integralmente. Parecer geral continua NO-GO.
- **Próxima ação:** continuar o inventário e medição de cores diretas em orçamentos/detalhes, documentos, serviços, mídia e estados semânticos; depois executar zoom real 200% e revisar contraste/foco restante. CT-UI-008 (estados) permanece independente.

### Continuidade — revisão de alpha do verificador de contraste, 08/12/2026

- **Skills consultadas:** `$neritech-portal` e `$neritech-design` v1.1.0 agora estão disponíveis em `.agents/skills/`. A revisão exige considerar alpha dos pares reais; o teste já limitava opacidade CSS e fundo opaco, mas não rejeitava explicitamente alpha do texto.
- **Ajuste:** o helper de CT-UI-007 agora falha se não encontrar cor computada/fundo opaco e exige alpha do texto >=0,99 antes de atribuir razão. Texto translúcido não pode ser considerado aprovado sem composição explícita.
- **Reteste DEV:** `node --check` e o cenário Playwright autenticado passaram, 1/1 sem falhas/erros/skips; método 47,29 s, Maven 51,205 s; PostgreSQL 16.16/Testcontainers, 47 migrations validadas e aplicadas até V402. `npm run build` permanece válido do lote imediatamente anterior; fontes do app não mudaram.
- **Status:** CT-UI-007 continua pendente por cobertura parcial de telas/estados/zoom; contagem da matriz não mudou. Próximo lote: cores/estados restantes e zoom real 200%, sem reexecutar esta medição sem alterações relevantes.

### Continuidade — último serviço no Início, 08/12/2026

- **Retomada e escopo:** branch `neritech/master`, base publicada L4 `7420b0e1`. Retomada exata da pendência “Último serviço” em `RF-PORT-INI-001`; nenhuma tela/módulo externo foi homologado neste lote. Usuário, veículo, escritório e ordens de teste são sintéticos.
- **Commit L5:** `631e4323f5d945da7f3a7a57d7e95449630f1dac` (`feat(portal): show latest completed service on home`); alterações locais de outras frentes ficaram fora do commit.
- **Análise e implementação:** a origem oficial disponível é `ordens_servico.data_entrega`, preenchida pela conclusão física da entrega. Novo endpoint autenticado `GET /v1/portal/servicos/ultimo`, BFF `/api/portal/servicos/ultimo` e cartão shadcn/Tabler no Início. O SQL deriva empresa/cliente do vínculo ativo, junta o veículo dentro do mesmo escopo, ordena entregas, exclui orçamento/venda/perda total e retorna placa, veículo e data. Não retorna número de OS ou valores/observações internas. O cliente não fornece identificador de OS.
- **Defeito e resolução:** no primeiro E2E, a data recebida com hora provocou `Invalid Date` porque o formatador lia timestamp como `YYYY-MM-DD`. O erro foi registrado, a função passou a selecionar apenas os primeiros dez caracteres, e build/E2E passaram depois. Um terceiro E2E com asserts adicionais de contraste também passou; limite de tentativas da mesma causa foi respeitado. Não contabilizar a primeira falha como aprovação.
- **Testes:** `npm run typecheck` e `npm run build` (Next 16.4.3) aprovados; `node --check FrontEnd/playwright/portal-preferencias-real-smoke.cjs` e `git diff --check` aprovados. Teste API `ultimoServicoExigeVinculoAtivoEIsolaClienteEmpresa`: 1/1, método 35,73 s/Maven 45,762 s. E2E autenticado final `playwrightClienteAlteraPreferenciaOperacionalComAutenticacaoReal`: 1/1, método 52,04 s/Maven 55,801 s. PostgreSQL 16.16/Testcontainers; Flyway validou 47 migrations e aplicou até V402.
- **Cobertura direta:** teste PostgreSQL verificou estado vazio, maior `data_entrega`, tipos excluídos, outro tenant com data posterior, vínculo cruzado (404), sessão ausente (401), `no-store` e payload mínimo. E2E real comparou resposta BFF e cartão em claro/escuro, incluindo data, descrição/placa, contraste >=4,5:1, sete rotas e viewports 320/768/1440 sem overflow.
- **Visual:** capturas atualizadas `evidencias/ui/portal-screen-inicio-light-1440.png` e `portal-screen-inicio-dark-1440.png` revisadas. O novo card está legível em ambos os temas e expõe somente campos públicos previstos. Também foram revisadas capturas de Login claro, Veículos claro e Documentos escuro como regressão visual, sem alterar o status dessas telas. Os percentuais de Design System não aumentam sem validação integral por tela.
- **Matrizes e expansão justificada:** última cláusula de `RF-PORT-INI-001` agora está implementada (8/8, 100%). Como os 170 CT originais não tinham controle específico para esse dado, foi acrescentado exatamente um controle não redundante `CT-PROJ-009`, aprovado com evidência API/DB/BFF/UI. Os 170 anteriores foram preservados. Matriz atual: **171 totais**, 157 aprovados, 11 pendentes, 1 bloqueado, 2 N/A, 0 reprovados; aplicáveis **157/169 = 92,9%**. RF/RN **36/40 = 90,0%**; incluindo RNF **36/44 = 81,8%**; regras **17/19 = 89,5%**; Design System **8/128 = 6,3%**. Início: RF **8/8**, CT diretos **5/5**, homologação integral continua 0/1. Portal: **0/7 telas** integralmente homologadas, parecer **NO-GO**.
- **Documentação:** `evidencias/l5-ultimo-servico.md`, `evidencias/aplicabilidade-l5-42-secoes.csv`, `evidencias/rf-port-ini-001-itens.csv`, `matriz-rastreabilidade.csv` e `matriz-acompanhamento-telas.csv` atualizados. O histórico L4 permanece preservado.
- **Próximo controle:** retomar `CT-UI-007` no próximo componente/estado sem contraste medido, reaproveitando os asserts do Início. `CT-UI-006`, `CT-UI-008`, outros requisitos, DS transversal e gates HML seguem abertos. Não repetir o teste L5 sem alteração relacionada.


### L6 — CT-UI-007, contraste em estados preenchidos, 08/12/2026

- **Retomada:** branch `neritech/master`, baseline HEAD `04ffd29b`; nenhum arquivo de outras frentes entrou neste lote. Skills locais consultadas: `$neritech-portal` v2.0.0, `$neritech-design` v1.1.0 e `$neritech-auto` v1.3.1; usadas também as instruções locais de Vercel Web Design Guidelines, React Best Practices, shadcn/ui e frontend-testing-debugging. Browser plugin não disponível; Playwright real foi usado conforme fallback registrado.
- **Mudanças:** contraste de títulos/total em Orçamentos usa `--ds-text-primary`. O E2E cria orçamento publicado sintético pela API real e exige que a proposta e seu PDF apareçam em `/orcamentos` e `/documentos`. Sem alteração de contratos, backend de produção ou migrations.
- **Defeito e tentativa:** primeira execução com a nova fixture falhou em dois nós do tema escuro (1,18:1). Causa raiz: cores claras `#273642` fixas em título e valor. Uma correção aplicada; o reteste focal passou. Teste final 1/1, sem falhas/erros/skips; 54,86 s de teste e Maven 59,020 s; PostgreSQL 16.16/Testcontainers e 47 migrations até V402. `npm run build` Next 16.4.3, TypeScript e 42 rotas passou.
- **Revisão visual:** 15 capturas autenticadas (sete telas nos dois temas, mais Login claro) foram revistas. Orçamentos e Documentos mostram uma proposta e um PDF reais do fixture. Relatório/capturas: `evidencias/l6-ct-ui-007-contraste-populado.md` e `evidencias/ui/portal-ct-ui-007-l6-*.png`.
- **Status:** `CT-UI-007` continua `PENDENTE`: executor headless não efetivou atalho de zoom (`devicePixelRatio`/`innerWidth` sem mudança); `DISPLAY` e `xvfb-run` ausentes. Zoom nativo real a 200%, leitor de tela, forced-colors, overlay, detalhes/recibos e estados restantes não foram comprovados. A auditoria parcial exercitou sete rotas em claro/escuro a 1440 px, incluindo 211 nós de texto visíveis por tema e placeholders. Nenhuma aprovação WCAG integral.
- **Matrizes:** status de controle e percentuais não mudaram: 157/169 aplicáveis aprovados (92,9%), 11 pendentes, 1 bloqueado, 2 N/A, 0 reprovados; Design System 8/128 (6,3%); 0/7 telas integrais. `matriz-rastreabilidade.csv` recebeu o resultado/evidência parciais; `matriz-acompanhamento-telas.csv` registra que o L6 não altera os numeradores. Parecer DEV: NO-GO integral; HML/PRD não usados.
- **Seções da metodologia aplicadas neste lote:** 01–07, 22, 27–28, 31–32 e 36–42. Fora do escopo do lote: 08–21, 23–26, 29–30 e 33–35; justificativas detalhadas em `evidencias/l6-ct-ui-007-contraste-populado.md`.
- **Próximo controle executável:** `CT-UI-008` — loading, vazio e erro de conexão nas sete rotas. Depois retomar as lacunas de CT-UI-007, preservando o status pendente até validar o zoom nativo e os estados/overlays faltantes.

### L7 — CT-UI-008, carregamento/vazio/erro e recuperação, 08/12/2026

- **Retomada:** branch `neritech/master`, baseline publicado `88cea7a8`; `origin/neritech/master` é ancestral direto (36 commits locais à frente). Alterações não relacionadas não foram incluídas.
- **Correção funcional:** busca repetida com o mesmo termo não reexecutava o efeito após erro offline porque o estado do filtro não mudava. `/veiculos` agora incrementa a tentativa em cada envio. O mesmo filtro, após voltar a rede, consulta a API outra vez.
- **Teste DEV final:** build Next.js 16.4.3/TypeScript/42 rotas aprovado; `PortalConviteIntegrationTest#playwrightClienteAlteraPreferenciaOperacionalComAutenticacaoReal` passou **1/1, 0 falhas, 0 erros, 0 skips**; Maven 78 s. PostgreSQL 16.16/Testcontainers; 47 migrations validadas até V402. O teste usa login real do fixture sintético.
- **Cobertura:** loading aguardando chamadas reais do BFF nas sete rotas; vazio no Início, Agendamentos e Serviços e filtros vazios reais de Veículos, Orçamentos e Documentos; Minha conta não tem lista à qual se aplique vazio; erro de rede em todas as sete rotas; offline real do Chromium em Veículos e recuperação com repetição da mesma busca. Capturas autenticadas de 1440 px revistas em loading, cinco vazios e dois erros.
- **Descoberta da fixture de teste:** manter sessão e seleção autenticadas exige liberar `/api/portal/sessao` e `/api/portal/oficinas/{id}/selecionar`; a interceptação agora retém apenas chamadas de dados. Um alerta vazio identificado é o `#__next-route-announcer__` oculto do Next.js, não erro da tela.
- **Evidência:** `evidencias/l7-ct-ui-008-estados.md`, `evidencias/aplicabilidade-l7-42-secoes.csv` e `evidencias/ui/portal-ct-ui-008-*.png`. `CT-UI-008` passou a `APROVADO`.
- **Totais:** 158/169 controles aplicáveis aprovados (93,5%), 10 pendentes, 1 bloqueado, 2 N/A, 0 reprovados; 171 controles. Design System 8/128 (6,3%); 0/7 telas integralmente homologadas; parecer integral DEV NO-GO. HML/PRD não usados.
- **Próximo controle independente:** `CT-UI-003` — trocar contexto e verificar limpeza/isolamento dos dados. Reutilizar testes multi-oficina já aprovados onde o código não mudar; não repetir o contraste L6. Zoom real/overlays e cobertura WCAG integral continuam pendentes em CT-UI-007/006.

### L8 — CT-UI-003, reconciliação de evidência multi-oficina, 08/12/2026

- **Retomada:** branch `neritech/master`, baseline publicada `2877a5da`; CT-UI-003 era o próximo controle pendente.
- **Reuso sem duplicação:** CT-ISO-006 já validou a área de conteúdo limpa enquanto a resposta de seleção B está pendente e somente os dados de B após a resposta. CT-PROJ-002 ampliou a prova ao resumo A=1/B=2, retorno à oficina A e independência entre duas abas. Ambos foram aprovados nos respectivos checkpoints e têm relatórios/capturas versionados.
- **Revalidação do histórico:** comparei os trechos exatos do handler `trocarOficina` e das assertions Playwright desde o commit que registrou a prova multi-oficina; estão inalterados. Alterações posteriores do shell são ícones/tema/skip link, e L7 alterou somente repetição de busca em Veículos. Nenhuma pode invalidar o resultado da transição. A revisão visual das capturas versionadas confirmou conteúdo vazio durante seleção e apenas os veículos sintéticos B depois.
- **Resultado:** `CT-UI-003 APROVADO` por equivalência direta de critério, sem retestar ou duplicar dados. Relatório: `evidencias/l8-ct-ui-003-reconciliacao.md`; mapa de aplicabilidade: `evidencias/aplicabilidade-l8-42-secoes.csv`.
- **Totais:** 159/169 controles aplicáveis aprovados (94,1%), 9 pendentes, 1 bloqueado, 2 N/A, 0 reprovados; 171 controles. Design System 8/128 (6,3%); 0/7 telas integrais; DEV geral NO-GO. HML/PRD não acessados.
- **Próximo controle:** `CT-UI-004` — aprovação parcial e resposta HTTP 409; procurar provas existentes da divergência e retestar somente se a evidência não cobrir o critério.

### L9 — CT-UI-004, aprovação parcial e conflito 409, 08/12/2026

- **Retomada:** branch `neritech/master`, baseline publicado `5233f8ad`; próximo controle do L8. Escopo limitado à jornada de decisão de orçamento no Portal, seu BFF e o estado retornado da API.
- **Reuso:** evidência anterior CT-ORC-006 já cobria decisão parcial e persistência de item/motivo; CT-ORC-013 cobria revisão obsoleta 409. A alteração foi a prova de interface autenticada, incluindo recuperação no mesmo fluxo.
- **Teste atualizado:** fixture sintética incluiu segundo orçamento publicado com dois itens. O Playwright executou a jornada real: revisão obsoleta recebeu 409, alerta seguro apareceu sem limpar seleções; reenvio com a mesma chave idempotente obteve 200; a tela e o GET autenticado refletiram `PARCIALMENTE_APROVADO`, itens `APROVADO`/`REJEITADO` e recibo. Capturas `evidencias/ui/portal-ct-ui-004-conflito-409.png` e `portal-ct-ui-004-aprovacao-parcial.png` revisadas visualmente.
- **Resultado DEV:** `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` — 1/1, 0 falhas/erros/skips; método 104,1 s, Maven 1m53s. PostgreSQL 16.16/Testcontainers e 47 migrations Flyway validadas/aplicadas até V402. `node --check`, `npm run typecheck` e diff check direcionado aos arquivos de teste passaram. Build de produção foi reutilizado: nenhum componente TypeScript de produto foi alterado neste lote.
- **Correções da prova:** tentativas intermediárias encontraram seletores ambíguos após a fixture acrescentar recibo, uma asserção que esperava mensagem interna quando o BFF corretamente expõe mensagem segura, seleção não específica de comprovante e nome incorreto de coluna na fixture. Cada causa foi corrigida uma vez; o reteste final passou. As falhas de fixture não foram contadas como aprovação.
- **Matrizes:** `CT-UI-004 APROVADO`; Orçamentos agora 37/37 CT diretos aprovados. Total: **160/169 aplicáveis (94,7%)**, 8 pendentes, 1 bloqueado, 2 N/A, 0 reprovados; 171 controles. RF/RN 36/40 (90,0%); incluindo RNF 36/44 (81,8%); regras 17/19 (89,5%); Design System 8/128 (6,3%); 0/7 telas integrais. Parecer DEV continua NO-GO; HML/PRD não acessados.
- **Seções aplicadas:** 01–08, 12, 14–23, 27, 29–30, 32, 36–42. Não aplicáveis a este lote: 09–11 (campos/documentos e CRUD), 13 (busca/filtros), 24–26 (permissões internas, isolamento entre empresas e LGPD/auditoria não alterados; controles próprios permanecem separados), 28 (tipografia), 31 (responsividade não alterada), 33–35 (performance, integração externa, impressão/exportação). Justificativas por seção em `evidencias/aplicabilidade-l9-42-secoes.csv`.
- **Próximo controle:** `CT-NOT-005` — preferência operacional respeitada, primeira pendência executável que segue na matriz. CT-UI-006/007 e demais controles permanecem abertos.

### L10 — CT-NOT-005/007, feed e entrega operacional, 08/12/2026

- **Retomada:** branch `neritech/master`, HEAD local `8dc78184`; `origin/neritech/master` era ancestral direto (1 commit local à frente antes deste lote). Worktree contém mudanças concorrentes em Backoffice, OS, Relatórios, Compras e outras evidências; staging restrito aos arquivos Portal deste lote. L10 publicado em `1a088279`.
- **Implementação:** V403 criou notificações por vínculo; API autenticada/BFF `no-store`, filtro/paginação e leitura; UI adicionou `/notificacoes` e link no cabeçalho. Eventos operacionais agora conectam agenda, orçamento, status de OS notificável e entrega física. Preferências por canal orientam criação do feed/outbox; e-mail é cifrado, verificado novamente antes do envio e cancelado se a preferência for desabilitada. A comunicação por template legado é suprimida para e-mail de clientes com vínculo Portal para evitar bypass/duplicação.
- **Evidência direcionada:** `PortalConviteIntegrationTest` 5 métodos + `PropostaOrcamentoServiceItemRulesTest` 6 testes = **11/11** aprovados. Reexecutados: paginação/revogação API **1/1**, status de OS com template e EMAIL desativado **1/1**, SMTP local operacional/cancelamento de preferência **1/1**, Playwright autenticado **1/1** (72,14 s; Maven 1m16s). Flyway aplicou V403 em PostgreSQL 16 Testcontainers. `npm run typecheck`, `npm run build` (44 páginas Next), `node --check` passaram. Capturas desktop/mobile 390 px revisadas em `evidencias/ui/portal-notificacoes-operacionais-*.png`.
- **Correção de teste:** o smoke atualizado encontrou orçamento e agenda no feed, ambos eventos reais. A assertion antiga de item único foi substituída por verificações explícitas dos dois e da leitura persistida. O MIME de teste local foi decodificado antes de validar os acentos. Resultado final passou; nenhuma falha de produto foi ocultada.
- **Matriz:** `CT-NOT-007 APROVADO` por isolamento e ocultação do feed após revogar vínculo A, mantendo vínculo B acessível. `CT-NOT-005 PENDENTE`: produtores testados cobrem AGENDAMENTO, ORCAMENTO, SERVICO e RETIRADA; o código/base oficial não oferece fonte verificável de evento `MANUTENCAO`; não foi inventado evento. SMTP externo em HML não foi usado.
- **Totais:** 161/169 aplicáveis aprovados (95,3%), 7 pendentes, 1 bloqueado, 2 N/A, 0 reprovados; 171 controles. Minha conta 16/17 CT diretos; RF/RN 36/40 (90,0%); com RNF 36/44 (81,8%); regras 17/19 (89,5%); DS 8/128 (6,3%); telas integrais 0/7. DEV integral permanece **NO-GO**; HML/PRD não homologados.
- **Skills:** `neritech-portal`, `neritech-design` e `neritech-auto` locais usados; também `frontend-testing-debugging`, shadcn/ui, guias React/Vercel locais. OpenAI Product Design não estava instalado; Frontend Design, UX Research, Design Audit e Design QA não estavam disponíveis como runtimes. Figma estava disponível, sem arquivo de comparação.
- **Aplicabilidade das 42 seções:** avaliação e justificativa individual em `evidencias/aplicabilidade-l10-42-secoes.csv`.
- **Evidência completa do lote:** `evidencias/l10-ct-not-005-007-notificacoes.md`.
- **Próximo controle independente executável:** `CT-UI-006` — completar a verificação de teclado/foco na nova rota e reconciliar as superfícies restantes. CT-NOT-005 continua pendente à espera de uma fonte real para manutenção; CT-UI-007, CT-OPS-001–004 e CT-SEC-006 permanecem abertos/bloqueados conforme matriz.

### L11 — CT-UI-006 (notificações), CT-OPS-001 e CT-OPS-002, 08/12/2026

- **Retomada:** branch `neritech/master`, checkpoint L10 publicado em `1a088279`. Nenhum serviço DEV persistente, HML ou PRD foi alterado ou acessado.
- **CT-UI-006 — evidência parcial:** o smoke Playwright autenticado agora aguarda os dois eventos persistidos na rota `/notificacoes` antes de verificar a ordem Tab e `:focus-visible`. A execução percorreu sete telas existentes e a tela de notificações em 1440 px; as capturas desktop e 390 px mostram o foco visível no botão de leitura. Reteste `PortalConviteIntegrationTest#playwrightClienteAlteraPreferenciaOperacionalComAutenticacaoReal`: 1/1, sem falhas/erros/skips; método 68,25 s, Maven 1m12s. Capturas desktop/mobile foram revistas. CT-UI-006 permanece **PENDENTE**: faltam estados e overlays nas demais telas, diálogos/drawers e interfaces auxiliares.
- **CT-OPS-002 — aprovado:** execução focada `PortalMigrationUpgradeTest,PortalNotificacoesMigrationUpgradeTest`: 2/2. O caso legado migrou V389→V390 com dados de decisões sintéticos preservados; novo caso migrou V402→V403 mantendo um registro empresarial e verificando tabela, restrição de idempotência e índice. A instalação limpa V1→V403 no PostgreSQL 16.16/Testcontainers foi comprovada no lote L10. O teste legado foi corrigido para limitar explicitamente o alvo em V390, preservando sua finalidade de validar a migração V390 em vez de falhar após aplicar migrations posteriores.
- **CT-OPS-001 — pendente:** a auditoria encontrou que `.github/workflows/portal-cliente-quality.yml` só tinha gatilho para `feature/develop` e `.github/workflows/backend-ci.yml` só para `master`; o commit L10 não gerou workflow `push`. O check GitHub combinado de `1a088279` registrou `Vercel – neritechauto-sistema: success` e `Vercel – neritechauto_portal: failure`; o destino externo não foi aberto e a causa não foi inferida. Adicionado `neritech/master` aos gatilhos `push` e `pull_request` dos dois workflows; aguarda execução GitHub no commit publicado. Rulesets do repositório retornaram vazios; proteção tradicional da branch segue sem comprovação.
- **Matriz:** CT-OPS-002 agora APROVADO; CT-UI-006 e CT-OPS-001 permanecem PENDENTES. Total: **162/169 controles aplicáveis aprovados (95,9%)**, 6 pendentes, 1 bloqueado, 2 N/A e 0 reprovados (171 controles). O Portal continua **NO-GO** em DEV; 0/7 telas integralmente homologadas. HML/PRD não homologados.
- **Evidências:** `evidencias/l11-ct-ui-006-foco-notificacoes.md`, `evidencias/l11-ct-ops-001-github-gate.md`, `evidencias/l11-ct-ops-002-migrations-clean-upgrade.md` e capturas `evidencias/ui/portal-notificacoes-operacionais-*.png`.
- **Próximo controle:** publicar os gatilhos corrigidos e validar a execução GitHub em `neritech/master`; depois retomar `CT-UI-006` nos overlays/estados auxiliares. CT-NOT-005 continua pendente sem fonte de domínio de MANUTENCAO; CT-UI-007, CT-OPS-003/004 e CT-SEC-006 permanecem abertos conforme matriz.

### L12 — reteste do gate de backend, 08/12/2026

- **CI oficial no commit `69a4035a`:** workflow Portal `48039241798` passou em typecheck e build. Workflow backend `48039241936` falhou antes da execução dos testes: `RecursosReferenciaControllerTest` usava o construtor e o método de importação anteriores à integração de `ImportacaoExecucaoService` e ao cabeçalho de arquivo. A falha bloqueia diretamente o gate comum, embora o teste seja de outro módulo.
- **Correção mínima da fixture:** injetado mock de `ImportacaoExecucaoService` e informado `servicos-sinteticos.csv`; nenhuma lógica de produto foi alterada. `RecursosReferenciaControllerTest` passou 12/12; `mvn -DskipTests verify` passou localmente. O novo `mvn verify` completo do GitHub ainda precisa confirmar a correção após o próximo push.
- **Limite do gate:** consulta de rulesets retornou `[]`; leitura de branch protection tradicional recebeu HTTP 403 `Resource not accessible by integration`. CT-OPS-001 fica **PENDENTE** até o CI atualizado e confirmação de um gate efetivo; resultado Vercel permanece sem diagnóstico, pois nenhum deployment externo foi aberto.
- **Estado DEV:** migrations CT-OPS-002 aprovadas em L11; CT-UI-006 permanece parcial. Nenhuma nova porcentagem ou status de homologação muda nesta etapa; HML/PRD não acessados.
- **Próximo passo:** publicar a correção da fixture e acompanhar o backend `mvn verify` no GitHub; depois continuar controles independentes e rever CT-OPS-001 com o resultado da execução.

### L13 — continuidade local DEV, runtime e smoke visual, 08/12/2026

- **Retomada e publicação anterior:** branch `neritech/master`; correção de fixtures publicada em `db38c7717b26f0decb7cc595f2a7276a55877dfc`. O backend CI `48060920494` passou integralmente no GitHub. Rulesets seguem vazios e o endpoint de proteção tradicional continua inacessível (403); CT-OPS-001 permanece PENDENTE. O check Vercel do Portal reportado no commit base falhou; seu destino não foi aberto e a causa não foi inferida.
- **Perfil DEV e banco autorizado:** Next local em `127.0.0.1:3001` com `APP_ENV=dev`; backend local em `127.0.0.1:8080` com perfil Spring `dev`. O PostgreSQL `nerisys` local (15.4) foi atualizado após preflight somente leitura e backup privado validado antes da escrita. Flyway aplicou V387–V403: 48 migrations bem-sucedidas, 0 falhas, schema 403. Sem Docker local, sem banco compartilhado, sem HML/PRD, sem seeds/importações/bootstrap e sem exclusão de dados empresariais.
- **Saúde e compilação:** readiness do backend `UP`; servidor permanece ativo. `npm run typecheck` passou. Build Next isolado (`PORTAL_E2E_ISOLATED_BUILD=true npm run build`) compilou, verificou TypeScript e gerou 45 páginas, incluindo `/icon.svg`, em diretório ignorado pelo Git. Dependências já fixadas no lock foram restauradas em `node_modules` e conferidas por SRI; manifests/lockfile não foram alterados.
- **Correção do Portal:** acrescentado `PortalCliente/app/icon.svg` com ícone Tabler de carro e token de cor primária existente, cobrindo o 404 de favicon observado no smoke local.
- **Smoke de login e responsividade:** Playwright em `/login` obteve HTTP 200, título esperado, foco por link/e-mail/senha/revelar senha, alternância da senha e acesso visual ao fluxo de recuperação. BFF de sessão sem autenticação respondeu 401 sem `Set-Cookie`, como esperado. Nove larguras, de 320 a 1920 px, sem overflow horizontal; reteste limpo sem erros de console ou respostas ruins. Capturas revisadas: `evidencias/ui/portal-local-dev-login-1440.png` e `portal-local-dev-login-390.png`. O login autenticado foi evitado para não gravar sessão ou fixture no banco empresarial.
- **Matriz e limites:** nenhum controle mudou de status. `CT-OPS-001` segue PENDENTE; `CT-OPS-003` permanece PENDENTE sem exercício A/B; `CT-OPS-004` permanece PENDENTE apesar de backup, migrations, readiness e smoke local, pois faltam limpeza/validação integral e smoke HML. `CT-UI-006` permanece PENDENTE com foco verificado somente no login; `CT-UI-007` permanece PENDENTE sem zoom real a 200%, auditoria completa de contraste claro/escuro e leitor de tela. `CT-SEC-006` continua BLOQUEADO sem proxy HML verificável; `CT-NOT-005` permanece PENDENTE sem evento `MANUTENCAO` definido e validação SMTP externa.
- **Totais:** 162/169 controles aplicáveis aprovados (95,9%), 6 pendentes, 1 bloqueado, 2 N/A, 0 reprovados; 171 controles. Design System 8/128 (6,3%); 0/7 telas integrais. DEV geral continua **NO-GO**; HML/PRD não homologados.
- **Evidência detalhada:** `evidencias/l13-local-dev-migrations-runtime-visual.md`.

### L14 — CT-UI-007, zoom real de 200% no login, 08/12/2026

- **Execução:** Chromium isolado abriu o login DEV local; o zoom nativo do Chrome foi aumentado pela interface até o indicador mostrar 200%. A janela foi encerrada após a captura; a sessão Chrome do usuário não foi usada para essa medição.
- **Resultado parcial:** em janela 1349 × 758 px, layout virou coluna única, o título e a introdução ficaram visíveis e o formulário prossegue com rolagem vertical. DOM em 200%: `innerWidth=720`, `clientWidth=712`, `documentElement.scrollWidth=712`, `body.scrollWidth=713`, DPR=2; sem overflow horizontal.
- **Matriz:** `CT-UI-007` continua PENDENTE. A prova cobre só a rota de login; ainda faltam zoom nas sete telas autenticadas, tema escuro, contraste total, leitor de tela, cores forçadas e estados auxiliares. Nenhum status ou percentual foi promovido.
- **Captura e detalhe:** `evidencias/ui/portal-local-dev-login-zoom-200.jpg`; `evidencias/l14-ct-ui-007-zoom-real-200-login.md`.
- **Totais:** permanecem 162/169 aplicáveis aprovados (95,9%), 6 pendentes, 1 bloqueado, 2 N/A; Design System 8/128 (6,3%); 0/7 telas integrais. Parecer DEV segue **NO-GO**; HML/PRD não homologados.

### L15 — CI remoto, notificações de manutenção e gates, 08/12/2026

- **Continuidade Git:** branch `neritech/master`; commit `703568a9` apresentou 1 falha em 698 testes no Backend CI `48074310782`, causada por comparação literal de timestamp: o valor do banco terminou em `.087310` e a string JSON em `.08731`. Corrigido o teste para comparar `LocalDateTime` já desserializado, no commit `3f92d741`, publicado após conferir o HEAD remoto. Nenhum force push.
- **CI atualizado:** Backend CI `48077491944` passou com BUILD SUCCESS: 698 testes, 0 falhas, 0 erros e 6 skips. O runner remoto usou PostgreSQL efêmero/Testcontainers. Tentativa local `test-compile` não serviu como validação: JDK 21 lançou `AccessDeniedException` ao fechar JAR no cache Maven em OneDrive. Nenhum teste rodou localmente nessa tentativa.
- **CT-NOT-005:** fonte real identificada no enum `TipoOS.MANUTENCAO`; produtor agora emite finalidade/título de manutenção em atualizações de status. Testes de integração verificam preferência EMAIL desligada para manutenção e classificação de `REPARO` como `SERVICO`; passaram na suíte CI. CT-NOT-005 continua PENDENTE até validação SMTP externa/HML, não acessado nesta tarefa.
- **CT-OPS-001:** a API da branch confirma `protected=false`, proteção desabilitada e nenhum check obrigatório. Backend CI passou, porém o check Vercel do Portal falhou por rate limit; o check Vercel do sistema passou. Não abrimos os destinos externos. Sem gate efetivo comprovado, CT-OPS-001 permanece PENDENTE.
- **CT-OPS-003:** reconciliada a evidência L10, que cobre isolamento entre dois vínculos no feed de notificações, leitura cruzada negada e vínculo B acessível após revogar A. Isso não cobre o isolamento nas sete telas/fluxos e não satisfaz o controle amplo; permanece PENDENTE. CT-OPS-004 também PENDENTE por cleanup/validação integral e smoke HML; CT-SEC-006 BLOQUEADO por ausência de proxy HML verificável.
- **Matriz:** nenhum status foi promovido. Totais conferidos diretamente: 162/169 aplicáveis aprovados (95,9%), 6 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados; 171 controles. Design System 8/128 (6,3%); 0/7 telas integrais. CT-UI-006/007 seguem pendentes por cobertura incompleta. DEV permanece **NO-GO**; HML/PRD não homologados.
- **Evidência detalhada:** `evidencias/l15-backend-ci-e-controles-pendentes.md`.

### L16 — CT-UI-006, foco nas rotas públicas de autenticação, 08/12/2026

- **Execução DEV:** Playwright Chromium local abriu `/login` e `/recuperar-senha` em 390 × 844 px; ambas HTTP 200. Tab percorreu todos os controles visíveis na ordem do DOM: 7 no login e 4 na recuperação. Cada um apresentou `:focus-visible`; ambas sem overflow horizontal.
- **Integridade:** não foram preenchidas credenciais nem enviados formulários; não houve criação de sessão, solicitação de recuperação, alteração de banco, Docker ou acesso HML/PRD.
- **Capturas revisadas:** `evidencias/ui/portal-local-dev-login-focus-email-390.png` e `portal-local-dev-recovery-focus-email-390.png`, com foco visível nos campos de e-mail. O runner temporário ficou em `.dev/cache` e foi removido ao final.
- **Matriz:** CT-UI-006 permanece PENDENTE; a nova prova cobre duas rotas públicas e complementa as sete telas/notificações já validadas. Faltam overlays/estados auxiliares e confirmação integral das demais superfícies. Totais sem mudança: 162/169 aprovados (95,9%), 6 pendentes, 1 bloqueado, 2 N/A; Design System 8/128 (6,3%); 0/7 telas integrais. Parecer DEV **NO-GO**.
- **Evidência detalhada:** `evidencias/l16-ct-ui-006-foco-auth-390.md`.

### L17 — CT-NOT-005, preferência operacional de manutenção, 08/12/2026

- **Retomada:** branch `neritech/master`; commit `5c4394949e98b26a4f8fb9cdbdad4e5e775f5341`, contendo somente ampliação de teste de integração do dispatcher para o cenário de manutenção. Não houve alteração de dados ou runtime do banco local nesta etapa.
- **Execução remota:** Backend CI `48082702534` terminou com `BUILD SUCCESS`. Suíte completa: **698 testes, 0 falhas, 0 erros e 6 skips**; `PortalOutboxDispatcherIntegrationTest`: **5/5, 0 falhas/erros/skips**. O runner GitHub Actions usou PostgreSQL/Testcontainers remoto; Docker não foi iniciado localmente.
- **Preferência e entrega de e-mail:** o teste `emailOperacionalUsaPreferenciaERevalidaAntesDoDespacho` enviou evento `SERVICO`, confirmou estado `ENVIADA` e MIME/conteúdo; mudou a preferência EMAIL para desabilitada antes do despacho do evento seguinte e confirmou `CANCELADA` sem mensagem; reabilitou EMAIL para `MANUTENCAO` e confirmou uma mensagem, conteúdo/título de manutenção, estado `ENVIADA` e incremento único da caixa SMTP de teste. A integração também confirma manutenção sem EMAIL habilitado e `REPARO` classificado como `SERVICO` (L15). A fonte de domínio mantém `TipoOS.MANUTENCAO` na finalidade própria.
- **Resultado:** `CT-NOT-005 APROVADO` **em DEV** para respeito às preferências operacionais e classificação/envio da manutenção. A prova usa SMTP loopback de teste; não atesta credenciais, entrega ou disponibilidade de provedor externo em HML/PRD. Nenhum ambiente HML/PRD foi acessado.
- **Totais:** **163/169 critérios aplicáveis APROVADOS (96,4%)**, 5 PENDENTES, 1 BLOQUEADO, 2 NÃO APLICÁVEIS e 0 REPROVADOS (171 controles). Design System 8/128 (6,3%); telas integrais 0/7. Permanecem pendentes CT-UI-006/007 e CT-OPS-001/003/004; CT-SEC-006 segue BLOQUEADO. Parecer geral DEV permanece **NO-GO**; HML/PRD não homologados.
- **Evidência:** `evidencias/l17-ct-not-005-preferencia-email-manutencao.md`; [Backend CI 48082702534](https://github.com/neritechauto-8548/neritechauto/actions/runs/48082702534).

### L18 — reconciliação da matriz por tela com L17, 08/12/2026

- SHA de referência: `0c327f3a8ce76780eb653900375af05bd325676b`, branch `neritech/master`; alterações locais preservadas, sem commit ou push.
- Auditoria determinística da matriz de rastreabilidade: 171 CT; 163 aprovados de 169 aplicáveis, 5 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados. CT-NOT-005 continua aprovado somente em DEV conforme evidência L17; SMTP loopback não comprova provedor externo.
- Corrigida a matriz de acompanhamento por tela, que ainda refletia o consolidado L10: Minha conta passou de 16/17 para 17/17 CT diretos; consolidado passou de 161/169 e 7 pendentes para 163/169 e 5 pendentes. Nenhum status da matriz de rastreabilidade foi alterado.
- Telas integrais continuam 0/7. Pendências confirmadas: CT-UI-006, CT-UI-007, CT-OPS-001, CT-OPS-003 e CT-OPS-004; CT-SEC-006 permanece bloqueado por proxy HML não disponível no ambiente DEV. HML/PRD não acessados.
- Próximo passo: avançar controles DEV independentes; a conta QA local foi criada após autorização e validação do banco DEV, sem alterar o e-mail principal do cliente.

### L19 — acesso QA local ao Portal para cliente josilene, 08/12/2026

- Alvo confirmado antes da gravação: perfil `dev`, banco `nerisys` em `127.0.0.1:5434`, PostgreSQL local; nenhuma instância compartilhada foi criada e Docker local não foi usado.
- Criada a conta sintética `qa.portal.dev@example.invalid` (`contas_portal.id=1`, estado `ATIVA`, nome `QA Portal DEV - Josilene`) e vínculo ativo (`vinculos_portal.id=1`) à empresa 12/cliente 11 (`josilene`). O cliente estava ativo e sem e-mail principal; esse cadastro não foi alterado.
- A senha usa Argon2id e foi entregue ao responsável nesta conversa; não foi salva no repositório. `email_verificado_em` permaneceu nulo. O endereço `.invalid` não recebe mensagens e nenhum convite foi enviado.
- A gravação inseriu auditoria QA (`CONTA_QA_PORTAL_CRIADA` e `VINCULO_QA_PORTAL_CRIADO`, ator `SISTEMA`); `autorizado_por=19` identifica o único usuário DEV ativo da empresa 12 com `CLIENTE_EDITAR`. O vínculo ativo é uma provisão de homologação local e não comprova aceite do cliente, posse de e-mail ou identidade real.
- Autenticação real no backend DEV: `POST /api/v1/portal/auth/login` retornou HTTP 200 e sessão com uma oficina; logout de verificação confirmado. Nenhuma alteração de status da matriz de homologação decorre deste acesso QA.

### L20 — retirada da consulta pública de OS por código, 08/12/2026

- Por solicitação do responsável, removidos a rota `/consulta`, o formulário exclusivo e o BFF `/api/portal/consulta`; retirados os links correspondentes do login, cabeçalho, estado vazio do histórico e página 404. O logotipo retorna à raiz, que encaminha para `/inicio` com sessão ou `/login` sem sessão.
- Removidos dos arquivos versionados a configuração da consulta pública e a descrição da rota. `/historico`, `/os/[id]` e as telas autenticadas do Portal 2.0 permanecem disponíveis.
- Nenhum dado, banco, API do backend ou ambiente foi alterado. Critérios da matriz permanecem sem mudança; `git diff --check` passou. Build e teste de navegador não foram executados neste lote.

### L21 — refatoração visual da tela Início do Portal, 08/12/2026

- **Base:** `neritech/master`, SHA `0c327f3a`. Escopo restrito à página `/inicio` e estilos próprios; alterações preexistentes permanecem preservadas. Nenhum menu, rota, contrato, integração, banco ou credencial foi alterado.
- **Referências aplicadas:** Notion D05 para saudação, resumo de veículos/serviços/agendamentos/orçamentos, histórico, atalho de agendamento e contato disponível; DS-10 para grid adaptativo; DS-16.1 para tokens Slate Premium; composição com Card/Button existentes e Tabler. Skills locais usadas: `neritech-design` 1.1.0, `neritech-portal` 2.0.0, `shadcn` e `frontend-testing-debugging`.
- **Implementação:** métricas resumidas em primeiro plano; acompanhamento de próximo agendamento e serviço em seção própria; histórico e contato agrupados; aviso de privacidade e atualização no rodapé; CTA de agendamento em destaque. Estados de carregamento/erro e dados continuam vindo dos mesmos endpoints. Layout adapta 3/2/1 coluna sem mudar navegação.
- **Validação:** typecheck focado na página e importações passou. Typecheck global e o tsconfig isolado continuam bloqueados por referências geradas obsoletas de `.next` a `/consulta` e `/api/portal/consulta`, removidas em L20; nenhum erro foi apontado na página refatorada. Playwright isolado recebeu `/inicio` → `/login` porque não carrega a sessão autenticada da captura; duas respostas 401 foram observadas. Sem captura autenticada nem prova de interação na tela. `git diff --check` passou.
- **Limites:** nenhuma suíte de testes foi executada; nenhum CT ou percentual foi promovido. Não houve escrita no banco `nerisys`, uso de Docker ou acesso a HML/PRD. Sem commit.

### L22 — aplicação do símbolo de marca validado no DEV, 08/12/2026

- **Autorização:** o responsável validou o kit para uso nesta interface DEV apesar do NO-GO de produção. Isso não altera o status do Notion, do Brand Kit ou de HML/PRD.
- **Implementação:** conectado ao cabeçalho do Portal o símbolo já existente em `landpage/public/neritech-logo.svg`, composto com o wordmark institucional; forma original preservada e cores resolvidas pelos tokens `--ds-brand-institutional`, `--ds-text-inverse` e `--ds-brand-logo-accent`. O componente compartilhado também mantém o mesmo conjunto na marca móvel de autenticação. Nenhum arquivo do Site foi alterado.
- **Validação:** `git diff --check` passou. Não rodei build, teste ou navegador neste incremento; as verificações autenticadas da tela permanecem pendentes. Nenhum dado, banco ou ambiente foi alterado. Sem commit.

### L23 — sidebar desktop e ajuste do logotipo do Portal, 08/12/2026

- **Implementação DEV:** o app shell agora ocupa a largura da tela; sidebar de 264px alinhada à borda esquerda em desktop, fixa visualmente durante a rolagem sob o cabeçalho, com ícones Tabler de 20px e os sete itens/estados de rota existentes. O breakpoint intermediário preserva 190px e o menu móvel continua horizontal.
- **Marca:** símbolo ampliado para 36px e alinhado ao wordmark no cabeçalho. Tokens de marca claros/escuros e conteúdo do menu preservados.
- **Validação e limites:** `git diff --check` executado; sem build, testes ou navegador. Nenhum status CT foi promovido; NO-GO para produção permanece. Sem alteração de dados/banco ou commit.

### L24 — correção do logotipo pelo Brand Kit v0.2.0-rc1, 08/12/2026

- **Correção:** após apontamento do responsável, substituída a composição improvisada e o SVG antigo da Landing Page pelas artes oficiais do kit indicado: `horizontal-positiva.svg` no tema claro e `horizontal-negativa.svg` no tema escuro. O lettering vetorial e o símbolo Essential 03C ficam preservados como entregues no kit.
- **Implementação:** `Brand` agora exibe os SVGs oficiais versionados, com a largura ajustada para o cabeçalho desktop e reduções em telas menores. O tema explícito, a preferência do sistema e o modo inverso continuam cobertos. Nenhum arquivo do Site foi alterado.
- **Validação e limites:** cópias comparadas com os SVGs fonte do kit e `git diff --check` executado. Não rodei build, testes ou navegador. O uso segue autorizado somente no DEV; `productionReady=false` e NO-GO de produção do Brand Kit permanecem. Sem alteração no Notion, dados, banco ou commit.

### L25 — identidade e texto da tela de acesso, 08/12/2026

- **Copy:** título da entrada atualizado para “Acompanhe seu atendimento.” e descrição para indicar serviços, orçamentos, agendamentos e documentos que a oficina compartilha. O rodapé explicativo deixou de repetir o nome da marca.
- **Marca:** o lockup horizontal oficial agora aparece acima do conteúdo de autenticação também em desktop, com o símbolo 03C e o logotipo NERITECH AUTO; o layout móvel mantém a marca e o espaçamento responsivo.
- **Validação e limites:** `git diff --check` passou. Não rodei build, teste ou navegador. Alteração visual apenas no Portal DEV; NO-GO de produção permanece. Sem alteração de dados/banco ou commit.

### L26 — menu lateral expansível e recolhível, 08/12/2026

- **Implementação DEV:** o menu do Portal ganhou controle de recolher/expandir. No desktop, a barra passa de 264/190px para 76px, mantendo os ícones; ao expandir, os rótulos voltam. Na faixa móvel, a barra horizontal existente conserva o controle e os itens em modo ícone quando recolhida.
- **Acessibilidade e comportamento:** controle por botão com nome acessível, estado `aria-expanded`, foco visível global e rótulos/`title` nos links mesmo quando recolhidos. Rotas, ícones e indicação de página atual foram preservados.
- **Validação e limites:** revisão estática e `git diff --check`; sem build, teste ou navegador. NO-GO de produção permanece. Sem alteração de dados/banco, Docker ou commit.

### L27 — remoção do título da tela de login, 08/12/2026

- **Implementação DEV:** removido o título visual “Acompanhe seu atendimento.” da tela de login, mantendo a descrição, marca, formulário e títulos das demais telas de autenticação.
- **Validação e limites:** `git diff --check` passou. Sem build, testes ou navegador. Sem alteração de rotas, dados, banco ou commit.

### L28 — link de recuperação abaixo da orientação de acesso, 08/12/2026

- **Implementação DEV:** “Esqueci minha senha” agora fica em uma linha própria, centralizada abaixo do aviso de que a oficina fornece o acesso.
- **Validação e limites:** `git diff --check` passou. Sem build, teste ou navegador. Sem alteração de rota, dados, banco ou commit.

### L29 — selo de ambiente junto ao seletor de tema, 08/12/2026

- **Implementação DEV:** removido o selo fixo do canto superior esquerdo do layout global. O indicador `DEV`/`HML` agora aparece agrupado junto ao seletor de tema no cabeçalho autenticado do Portal; ambientes sem etiqueta continuam sem selo.
- **Validação e limites:** `git diff --check` passou. Sem build, teste ou navegador. Sem alteração de dados/banco ou commit.

### L30 — controle da sidebar fixo na base, 08/12/2026

- **Implementação DEV:** ação de recolher/expandir movida para a base da sidebar e fixada visivelmente durante a rolagem do menu. Em estado recolhido, clicar em qualquer item com ícone expande a barra e navega para a rota selecionada.
- **Validação e limites:** revisão estática e `git diff --check`; sem build, teste ou navegador. Sem alteração de rotas, dados, banco, Docker ou commit.

### L31 — favicon padrão da marca no Portal, 08/12/2026

- **Implementação DEV:** substituído o ícone antigo de carro por `design/brand/v0.2.0-rc1/icons/favicon.svg` em `PortalCliente/app/icon.svg`. A convenção do Next.js detecta esse arquivo e gera a referência do ícone para a aba sem configuração extra de metadata.
- **Validação e limites:** hash do ícone do Portal confere com a fonte oficial do Brand Kit e `git diff --check` passou. Sem build, teste ou navegador; sem commit. O uso segue restrito ao DEV, mantendo NO-GO de produção.

### L32 — controle de tema por ícone sem lista, 08/12/2026

- **Implementação DEV:** seletor nativo substituído por botão Tabler com ícone do tema ativo. Clique percorre Sistema → Claro → Escuro → Sistema; a preferência continua persistida pelo provider existente, sem abrir lista.
- **Acessibilidade e validação:** botão possui nome acessível e tooltip com tema atual/próximo, suporta foco e teclado. `git diff --check` passou; sem build, testes ou navegador. Sem alteração de regra, dados, banco ou commit.
