# Checkpoint vigente — SIT-E02 parcial — 10/12/2026

- **Estado:** PARCIALMENTE HOMOLOGADA em DEV; encerramento não aprovado.
- **Etapa:** somente SIT-E02 — Design System, cabeçalho, rodapé e remoção técnica do Blog. SIT-E03 não iniciada. HML/PRD não acessados.
- **Branch/base:** `neritech/master`, base `b9ecc9ba1ce61b8f6551e0f2d126e6e1eaef2b9a`; alterações próprias de SIT-E02 registradas no commit publicado da branch.
- **Escopo vigente:** nove páginas (cinco centrais e quatro jurídicas), chrome compartilhado; textos jurídicos e conteúdo individual preservados. Rotas auxiliares `/bem-vindo`, `/email` e `/validar-telefone` preservadas.
- **Controles:** catálogo de 76 IDs únicos = 64 DS + 12 LP; 8 N/A justificados; 68 aplicáveis; 62 aprovados, 4 pendentes, 2 bloqueados, 0 reprovados. **62/68 = 91,18%.** Seções da metodologia 42 são mapeamento, não IDs/controles duplicados.
- **Pendentes:** `L-06.04` (zoom real 200%/400% e texto longo), `L-14.04` (revisão completa e tecnologia assistiva), `LP-01.02` (canal humano não aprovado), `LP-11.04` (avaliação manual de leitor de tela e zoom/reflow).
- **Bloqueados:** `LP-09.02` (número oficial de WhatsApp não fornecido/aprovado) e `LP-09.04` (link/destino depende do número). Nenhum dado inventado ou link inválido foi publicado.
- **Verificações:** build Next e TypeScript aprovados na cópia isolada DEV; 147/147 checks Playwright, 0 falhas; axe em 4 combinações desktop/mobile e claro/escuro, 0 violações/incompletos; 9 páginas × 8 larguras sem overflow; `/blog` e os três slugs históricos 404; sitemap sem Blog. Scripts lint/unit não existem no `landpage/package.json`.
- **Evidências:** `sit-e02/evidencias/`; relatório `sit-e02/relatorio-SIT-E02-2026-12-10.md`; matriz `sit-e02/matriz-rastreabilidade.csv`; aplicabilidade 42 `sit-e02/catalogo-42-secoes.md`.
- **Parecer:** NO-GO para concluir a SIT-E02 ou iniciar SIT-E03. Reabrir os controles pendentes/bloqueados após aprovar canal humano/número oficial e completar revisão manual de zoom/AT/microcopy.
- **Pedido atual:** autorizou explicitamente SIT-E02 em DEV e publicação documental/código em `neritech/master`; essa autorização não declara DOC-GATE global aprovado nem autoriza outra etapa.

O registro SIT-E01 aprovado abaixo permanece histórico e inalterado. Os registros de 08/12 permanecem não verificáveis para aprovação atual.

---

# Site Institucional NERITECH AUTO — checkpoint de homologação

## Encerramento documental SIT-E01 — 10/12/2026

**Estado:** CONCLUÍDA documentalmente; 5/5 controles documentais aprovados (100%). O responsável aprovou expressamente o escopo, páginas, menu, responsabilidades e exclusões com os ajustes registrados no relatório SIT-E01-escopo-2026-12-10.md. A quantidade aprovada é de nove páginas de conteúdo: cinco centrais e quatro jurídicas.

A distribuição histórica foi ajustada para 76 controles ativos em etapas únicas e quatro N/A por revogação LP-15. SIT-E01 contém LP-01.04, LP-02.01, LP-02.02, LP-02.04 e LP-09.03. LP-09.02 foi transferido para SIT-E02 e continua obrigatório, bloqueado até aprovação do número comercial oficial. A matriz documental com critérios objetivos e evidências está em matriz-rastreabilidade.csv.

O Blog está definitivamente fora do escopo. A remoção de links, navegação e rotas foi atribuída à SIT-E02 e a verificação SEO/sitemap à SIT-E13; LP-15.01–04 e seu histórico permanecem preservados como N/A. As rotas auxiliares /bem-vindo, /email e /validar-telefone permanecem preservadas até verificação dos consumidores e dependências nas respectivas etapas.

Valores/limites dos planos ficam para SIT-E06, condições de contratação para SIT-E06/SIT-E11, e documentos jurídicos/canal de privacidade para SIT-E12. Evidências/commits citados em 09/12 (480a0466 e 4d485779) não foram recuperados após busca nas branches remotas, refs e objetos locais; estão classificados como não verificáveis, sem aprovação atribuída. Novos testes foram encaminhados às etapas correspondentes.

**Percentual SIT-E01:** 5/5 = 100% do catálogo documental aprovado para esta etapa. Isso não declara homologação funcional do Site nem prontidão PRD/global. Não houve implementação, alteração de design, teste/runtime, acesso a HML/PRD ou início de SIT-E02. A SIT-E02 aguarda revisão do encerramento da SIT-E01.

Relatório: [SIT-E01-escopo-2026-12-10.md](SIT-E01-escopo-2026-12-10.md). Matriz: [matriz-rastreabilidade.csv](matriz-rastreabilidade.csv).

O registro abaixo, de 08/12, permanece como histórico e não comprova a aprovação da SIT-E01 ou o candidato Notion de 09/12.

Data: 08/12/2026. Resultado: **PARCIALMENTE HOMOLOGADO em DEV; NO-GO para avanço a HML/produção**.

## Identificação e limites

- Alvo: APP-002 — Site Institucional e Comercial; rotas públicas da Landing Page.
- Branch: `neritech/master`.
- SHA base observado: `0c327f3a` (checkout já continha alterações locais de Portal/SaaS; preservadas).
- Ambiente: perfil local DEV, APP_ENV=dev; Site em 127.0.0.1:3000 e prévia compilada em 127.0.0.1:3011.
- Restrições: sem Docker local, sem deploy/publicação e sem commit, conforme solicitado. Banco nerisys compartilhado não foi alterado.
- WhatsApp comercial: omitido conforme decisão do responsável; número oficial ainda não fornecido.
- Resultado não representa prontidão de produção nem percentual de conclusão.

## Alterações Site APP-002

- Ambiente e host tratados de forma fail-closed; DEV/HML sem indexação, robots e sitemap não publicam rotas DEV.
- Preços públicos e limites/comparações de planos não aprovados foram removidos; Pro e Ultra ficam “Sob consulta”.
- Claims de IA removidas das páginas de marketing e do FAQ.
- Página Sobre reorganizada com propósito, missão, visão e oito valores informados como aprovados.
- Formulário público exige cinco campos e consentimento; envia links legais para rotas locais do Site e não usa fallback de API de produção.
- Corrigidos overflow horizontal na Home em larguras intermediárias, sobreposição/duplicação do selo DEV no cabeçalho do cadastro e estouro do título DPA em 320 px.
- Rodapé inclui conteúdo e navegação do Site; sem link para WhatsApp.
- Arquivos principais: landpage/lib/site.ts, landpage/app/layout.tsx, landpage/app/robots.ts, landpage/app/sitemap.ts, landpage/app/api/trial/[action]/route.ts, landpage/app/precos/page.tsx, landpage/app/sobre/page.tsx, landpage/app/globals.css, landpage/components/trial-form.tsx e componentes de páginas/rodapé.

## Verificações executadas

- `npx tsc --noEmit`: aprovado.
- `APP_ENV=dev NERITECH_TRIAL_UI_TEST=true npm run build`: aprovado; Next.js gerou as 20 páginas estáticas e a rota dinâmica de API.
- Smoke de navegador Playwright: as 16 rotas abaixo responderam HTTP 200 em todas as larguras testadas; sem erros de página observados.
- Responsividade: 128 combinações (16 rotas × 8 larguras: 320, 375, 390, 768, 1024, 1280, 1440 e 1920 px), sem overflow horizontal e sem erros de página. Falta revisar visualmente todos os componentes e testar zoom/reflow.
- Interações observadas: menu móvel abre; tema claro/escuro alterna; aba de funcionalidades troca conteúdo; filtro do Blog reduz três cartões para um; primeiro Tab alcança o link “Ir para o conteúdo”.
- Cadastro: controles obrigatórios presentes; tentativa vazia permaneceu inválida e não emitiu POST. Captura final foi feita sem enviar dados e mostrou um único selo DEV no cabeçalho.
- Backend somente leitura: GET de status do trial e GET de planos responderam 200. Nenhum POST, mensagem de e-mail ou operação Stripe foi executada.
- Evidências visuais: `evidencias/inicio-desktop.png`, `evidencias/inicio-mobile.png`, `evidencias/funcionalidades-tablet.png`, `evidencias/planos-mobile.png`, `evidencias/sobre-dark-desktop.png`, `evidencias/teste-gratis-mobile.png`, `evidencias/dpa-mobile.png`.

Rotas verificadas: `/`, `/funcionalidades`, `/precos`, `/sobre`, `/blog`, `/blog/checklist-vistoria-evitar-processos`, `/blog/calculo-custo-hora-oficina`, `/blog/tendencias-veiculos-eletricos-2026`, `/termos-de-uso`, `/politica-de-privacidade`, `/politica-de-cookies`, `/dpa`, `/teste-gratis`, `/bem-vindo`, `/email` e `/validar-telefone`.

## Bloqueios e decisões pendentes

1. Não foi comprovada a jornada de sucesso do cadastro: o POST cria conta/persistência e pode acionar e-mail/Stripe; nenhum side effect foi autorizado neste ciclo. Transação, outbox, recuperação, ativação e provisionamento permanecem sem evidência E2E.
2. A conexão e as migrações PostgreSQL/Flyway não foram inspecionadas diretamente (`psql` não está disponível neste ambiente). Os GETs do backend não comprovam estado do banco, integridade ou isolamento multiempresa.
3. O backend DEV retornou URLs legais com domínio de produção; o formulário agora usa as rotas locais. As páginas legais continuam exibindo aviso de conteúdo migrado e aguardam validação jurídica/comercial.
4. Preços, limites e promessas comerciais permanecem sujeitos a aprovação. Não publicar valores ou limites.
5. WhatsApp permanece ausente conforme instrução; requer número comercial oficial antes de ser incluído.
6. Auditorias completas de segurança/LGPD, WCAG 2.2 AA, Core Web Vitals, integração e-mail/Stripe, Design System (incluindo o requisito oficial de ícones Tabler) e todas as rotas/viewport ainda estão pendentes.
7. Não houve validação completa de HML/produção. O estado oficial continua NO-GO / NÃO MEDIDO; nenhuma taxa percentual foi calculada.

## Catálogo de 42 seções — aplicabilidade e status

Usados somente os status previstos pela metodologia v1.3: APROVADO, PENDENTE e NÃO APLICÁVEL. PENDENTE inclui execução parcial; a justificativa indica o que foi coberto e o que falta.

| ID | Seção | Status | Evidência/justificativa |
|---|---|---|---|
| 01 | Identificação da atividade | APROVADO | Alvo APP-002, rota pública, branch e SHA base registrados. |
| 02 | Perfil profissional | APROVADO | Revisão de produto, frontend, backend, UX, QA e segurança aplicada ao escopo. |
| 03 | Diretrizes de execução | APROVADO | Perfil DEV local e restrições do usuário respeitados; sem Docker, commit ou deploy. |
| 04 | Ambiente DEV | PENDENTE | Site build e serviços de leitura responderam; falta inspeção direta do PostgreSQL/Flyway. |
| 05 | Engenharia reversa | PENDENTE | Rotas e componentes do Site inventariados; cadeia de signup e persistência não foi percorrida. |
| 06 | Inventário de funcionalidades | PENDENTE | Navegação, abas, filtro e cadastro observados; inventário completo de CTAs/estados não fechado. |
| 07 | Matriz de rastreabilidade | PENDENTE | Este checkpoint registra controles e evidências; matriz por requisito/API/persistência ainda falta. |
| 08 | Regras de negócio de oficinas | PENDENTE | Regras comerciais aplicadas ao conteúdo público; fluxo real de aquisição ainda não validado. |
| 09 | Validação individual de campos | PENDENTE | Obrigatoriedade dos cinco campos e consentimento verificada; limites e combinações não cobertos. |
| 10 | Documentos brasileiros | PENDENTE | CPF/CNPJ não testados com valores válidos, inválidos e extremos. |
| 11 | CRUD | NÃO APLICÁVEL | Site público não oferece CRUD de registros; cadastro de trial é criação de conta e está coberto nas seções 15/16. |
| 12 | Botões e ações | PENDENTE | Navegação, tema, tabs, filtro e submit inválido exercitados; nem todas as ações/estados foram testados. |
| 13 | Pesquisa, filtros e tabelas | APROVADO | Blog é a listagem aplicável; filtro de categoria validado de três para um cartão. Não há busca/tabela no escopo público auditado. |
| 14 | Status e ciclo de vida | NÃO APLICÁVEL | Páginas públicas não mantêm ciclo de vida de registros; trial não foi submetido. |
| 15 | Fluxos entre módulos | PENDENTE | Site consulta status/planos do backend; signup, ativação e SaaS não foram percorridos. |
| 16 | Jornadas ponta a ponta | PENDENTE | Rotas públicas e estado inválido do formulário cobertos; aquisição com sucesso não executada. |
| 17 | Impactos em módulos dependentes | PENDENTE | Não houve auditoria completa de Backoffice, SaaS, onboarding e billing. |
| 18 | Integridade transacional | PENDENTE | Nenhuma transação de cadastro foi executada/inspecionada. |
| 19 | Backend | PENDENTE | Dois GETs públicos responderam; implementação e persistência do POST não foram homologadas. |
| 20 | APIs | PENDENTE | GET status/planos 200; POST, erros e idempotência não exercitados. |
| 21 | PostgreSQL e Flyway | PENDENTE | Sem conexão SQL direta ou auditoria de migrações nesta execução. |
| 22 | Arquitetura e qualidade de código | PENDENTE | TypeScript e build aprovados; revisão estrutural e backend completos ainda faltam. |
| 23 | Segurança | PENDENTE | DEV fail-closed e noindex verificados; auditoria de segurança completa não realizada. |
| 24 | Usuários, cargos e permissões | PENDENTE | Provisionamento/permissões do usuário criado pelo trial não comprovados. |
| 25 | Isolamento multiempresa | PENDENTE | Não foram criadas contas/oficinas nem verificado isolamento no banco. |
| 26 | LGPD e auditoria | PENDENTE | Consentimento está presente; retenção, trilha e processos de dados pessoais sem auditoria. |
| 27 | UX/UI e Design System | PENDENTE | Capturas revisadas; conformidade integral, tokens e biblioteca oficial de ícones ainda não demonstrados. |
| 28 | Tipografia e negrito | PENDENTE | Revisão visual amostral feita; auditoria completa de tipografia e contraste pendente. |
| 29 | Formulários, modais e drawers | PENDENTE | Formulário e consentimento observados; teclado, mensagens, limites e estados completos não auditados. |
| 30 | Feedback e estados | PENDENTE | Estado vazio/inválido observado; sucesso, falha de rede, timeout e sessão não testados. |
| 31 | Responsividade | PENDENTE | 128 checks sem overflow nas 16 rotas e oito larguras; falta revisão visual completa e zoom/reflow. |
| 32 | Acessibilidade | PENDENTE | Link de salto alcançado por teclado; WCAG 2.2 AA, contraste e leitor de tela não auditados. |
| 33 | Performance | PENDENTE | Core Web Vitals e medições de carga não executados. |
| 34 | Integrações externas | PENDENTE | E-mail/Stripe/WhatsApp não foram acionados; nenhuma integração declarada homologada. |
| 35 | Relatórios, impressão e exportação | NÃO APLICÁVEL | Não há relatórios/exportação no Site público. |
| 36 | Playwright — autenticação | NÃO APLICÁVEL | Rotas públicas auditadas anonimamente; login/sessão autenticada pertencem ao SaaS e não foram executados. |
| 37 | Seleção de testes automatizados | APROVADO | Smoke, rotas, responsividade e interações foram escolhidos para mudanças de frontend; integração bloqueada foi registrada. |
| 38 | Massa de dados | PENDENTE | Não foram inseridos dados de trial; nenhum cenário de sucesso/duplicidade no banco. |
| 39 | Correção e regressão | APROVADO | Overflow em 1024 px e duplicação do selo DEV corrigidos e revalidados; build final passou. |
| 40 | Evidências e relatórios | PENDENTE | Screenshots, build e resultados Playwright registrados; faltam evidências de banco, integração e relatório automatizado completo. |
| 41 | Critérios e checkpoint | PENDENTE | Checkpoint criado; critérios integrais e dependências obrigatórias permanecem pendentes. |
| 42 | Relatório final/parecer/commit | APROVADO | Parecer parcial/NO-GO e estado sem commit reportados; commit fica para o usuário, conforme instrução. |

## Próximos passos para obter homologação integral em DEV

1. Definir janela autorizada para executar um signup de QA com efeitos em banco/e-mail/billing, ou fornecer mecanismo DEV isolado e aprovado.
2. Inspecionar PostgreSQL nerisys e Flyway em modo somente leitura antes de qualquer criação; depois validar cadastro, outbox, ativação e isolamento com massa sintética e cleanup aprovado.
3. Obter revisão jurídica/comercial do conteúdo legal e decisões oficiais para preços/limites; obter número oficial se o WhatsApp entrar no escopo.
4. Completar a matriz dos recursos/CTAs e a cobertura responsiva, acessibilidade, segurança e performance do Site.
5. Recalcular os status pelos controles aplicáveis, preservar o NO-GO até que os gates estejam demonstrados e atualizar este checkpoint e a página canônica no Notion.
