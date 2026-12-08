# L7 — CT-UI-008: carregamento, vazio, erro e recuperação

- **Data:** 08/12/2026 UTC.
- **Controle:** `CT-UI-008`; status `APROVADO` para o critério rastreado.
- **Branch:** `neritech/master`.
- **Ambiente:** DEV de teste, Spring Boot com PostgreSQL 16.16 efêmero via Testcontainers; Flyway validou 47 migrations até V402. Nenhum dado persistente de DEV, HML ou PRD foi usado.

## Análise e correção

O Playwright reteve chamadas reais ao BFF após a seleção autenticada da oficina. A primeira tentativa de busca offline em `/veiculos` mostrou que enviar novamente o mesmo termo não iniciava nova consulta, porque o efeito dependia apenas do texto do filtro. A tela agora incrementa um contador de tentativa a cada submissão; assim, repetir a mesma pesquisa após a rede voltar provoca nova chamada à API e atualiza o resultado. A API, o contrato e o filtro não foram alterados.

O teste deixa seguir as chamadas que estabelecem sessão e contexto da oficina e retém somente os pedidos de dados da tela. Para a falha de conexão, aborta as chamadas de dados. Uma jornada adicional desativa a rede do Chromium de verdade durante a busca, verifica o alerta de conexão e, após restaurar a rede, repete o mesmo termo e confirma o estado vazio devolvido pela API real.

## Resultado verificável

- Carregamento visível e requisição real retida: as sete rotas — Início, Agendamentos, Meus veículos, Meus serviços, Orçamentos, Documentos e Minha conta.
- Vazio com fixture DEV sintética: resumo de agendamentos no Início, próximos agendamentos e Meus serviços. Pesquisas sem correspondência comprovadas em Veículos, Orçamentos e Documentos por consultas reais à API.
- Minha conta tem dados de conta/preferências e não apresenta uma lista de conteúdo; portanto, estado de lista vazia não se aplica a esta rota.
- Falha de rede simulada por abort de requests exibiu a mensagem de erro em todas as sete rotas; os anúncios `role=status`/`role=alert` foram observados.
- Chromium autenticado foi colocado offline com `context.setOffline(true)`. A pesquisa mostrou o erro de conexão; a restauração da rede e o reenvio do mesmo termo concluíram com resultado vazio. Isso validou também o defeito e a correção de repetição da pesquisa.
- O alerta vazio `#__next-route-announcer__` observado pelo Playwright é o anunciador oculto de navegação do Next.js (`aria-live=assertive`), não um erro da tela; a asserção de recuperação procura a mensagem contextual específica.
- Capturas reais a 1440 px foram revistas: estado de carregamento, vazios das cinco telas com listas/resumos e erros em Documentos e Veículos offline.

## Testes executados

```text
node --check FrontEnd/playwright/portal-preferencias-real-smoke.cjs
npm run build                         # PortalCliente
bash scripts/dev/test-backend.sh '-Dportal.playwright.enabled=true' '-Dtest=PortalConviteIntegrationTest#playwrightClienteAlteraPreferenciaOperacionalComAutenticacaoReal'
git diff --check -- PortalCliente/app/(portal)/veiculos/page.tsx FrontEnd/playwright/portal-preferencias-real-smoke.cjs
```

Resultado final: `npm run build` passou (Next.js 16.4.3, TypeScript e 42 rotas); o teste focalizado passou **1/1, 0 falhas, 0 erros, 0 skips**. O PostgreSQL foi o container efêmero do teste e as 47 migrations chegaram a V402. `node --check` e `git diff --check` passaram antes do reteste final. As falhas anteriores foram de sincronismo da barreira de teste e da asserção de repetição do filtro; não foram contabilizadas como aprovação. A correção funcional foi seguida pelo build e por um reteste completo aprovado.

## Capturas

- [Carregamento — Meus serviços](ui/portal-ct-ui-008-loading-servicos-1440.png)
- Vazios: [Agendamentos](ui/portal-ct-ui-008-empty-agendamentos-1440.png), [Meus veículos](ui/portal-ct-ui-008-empty-veiculos-1440.png), [Meus serviços](ui/portal-ct-ui-008-empty-servicos-1440.png), [Orçamentos](ui/portal-ct-ui-008-empty-orcamentos-1440.png), [Documentos](ui/portal-ct-ui-008-empty-documentos-1440.png)
- Erros: [Documentos](ui/portal-ct-ui-008-error-documentos-1440.png), [busca offline em Meus veículos](ui/portal-ct-ui-008-error-offline-veiculos-1440.png)

## Aplicabilidade das 42 seções

O catálogo completo foi mantido; a aplicação abaixo é limitada a este controle de estados de interface, sem reduzir a homologação integral do Portal.

- Aplicáveis: 01–07 (retomada, escopo, ambiente, inventário e rastreabilidade), 22 (arquitetura/UI existentes), 27–30 (tokens, tipografia observada, formulário e estados), 32 (anúncios semânticos), 36–42 (Playwright autenticado, testes, massa sintética, correção/reteste, evidência, checkpoint e Git).
- Aplicáveis parcialmente: 19–21 (API/BFF e PostgreSQL reais foram exercitados, mas backend de produção/migration não mudou); 23 (autenticação existente foi preservada, sem nova auditoria de segurança); 28 (capturas revisadas, sem alteração tipográfica); 31 (evidências de UI são 1440 px; responsividade é controlada em CT-UI-005); 32 (roles foram observados, sem auditoria WCAG integral).
- Não aplicáveis a este lote: 08–18 (nenhuma regra automotiva, CRUD, ciclo operacional ou transação foi alterada); 24–26 (sem alteração de papéis, isolamento multiempresa, LGPD ou auditoria); 33–35 (sem carga/performance, integração externa ou relatórios/exportação).

## Métricas e continuidade

- Controles: **158/169 aplicáveis aprovados (93,5%)**; 10 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados; 171 controles totais.
- Design System: 8/128 (6,3%); CT-UI-008 não certifica DS completo.
- Telas integralmente homologadas: 0/7. Parecer de homologação integral DEV: **NO-GO**. HML e PRD não foram acessados.
- Próximo controle independente: `CT-UI-003` — troca de contexto e limpeza de dados. Manter CT-UI-007 pendente até zoom nativo, estados/overlays e lacunas restantes; CT-UI-006 segue pendente para superfícies e estados não cobertos.
