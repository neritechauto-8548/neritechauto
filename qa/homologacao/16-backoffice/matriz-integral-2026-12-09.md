# Backoffice — matriz integral de retomada DEV — 09/12/2026

## Parecer

**Status global: NO-GO para homologação integral e promoção.** Esta retomada concluiu uma validação DEV autenticada e uma inspeção limitada da navegação visual; não comprova todas as 34 telas, todos os 42 controles nem a prontidão de HML/PRD. O catálogo de controles por requisito/critério ainda não está fechado, então não há percentual confiável.

### Adendo de 10/12/2026

A consulta real de Assinaturas foi corrigida: `assinaturas_empresas` não possui `moeda`; a moeda agora vem de `planos_assinatura`. A alteração de código está no commit `794df0352cb7c46283eb54c33ad1f4db028b37c8`. O teste do controlador passou (3/3) e o smoke autenticado percorreu as 19 rotas ativas: 19 respostas HTTP 200, zero falhas de API, zero erros de página e zero erros de console. A falha foi corrigida, mas esse smoke continua sem aprovar a homologação funcional das telas. O login real DEV sem MFA e a leitura de sessão/auditoria passaram novamente (2/2); duas sessões sintéticas foram revogadas e o estado privado do navegador removido. O checkpoint atualizado é [checkpoint-2026-12-10.md](checkpoint-2026-12-10.md).

A decisão BO-17 aprova nove perfis administrativos e uma matriz por módulo. A migration V374 iniciou sete perfis e 17 permissões; no banco DEV atual em V403 confirmei sete perfis e 18 permissões. A matriz detalhada por recurso, ação, campo e composição continua sem definição homologada; não foram inventados grants nem feitas alterações de perfil ou migrations.

## Base, escopo e ambiente

- Repositório: `neritechauto-8548/neritechauto`; branch `neritech/master`.
- SHA base desta retomada: `a0dc14c3634c896a52a713c2a86e7660ef842933`. Commit validado nesta retomada: `184020e19b0c1bc71718c58a752cf6ea8aab7b80`.
- Fonte normativa: Notion `03. Backoffice`, decisões BO-01/02/12/17/20; BO-17 aprova nove perfis e limita exceção de MFA ao DEV local, validada no servidor.
- Escopo aprovado: 11 módulos e 34 telas. Blog é uma linha histórica excluída. Site institucional permanece bloqueado por delimitação de escopo pendente.
- DEV validado: PostgreSQL 16 local em `127.0.0.1:5434/nerisys`, schema `public`; 48 migrations aplicadas, Flyway até V403; API `:8080` e Backoffice `:3002` responderam health checks. Foi usado modo isolado `--backoffice-only`.
- Nenhum HML/PRD, dado real, migration nova, perfil, grant ou regra de negócio foi alterado. O Portal em `:3001` permaneceu fora deste teste isolado; a tentativa de full-stack anterior retornou HTTP 500 por módulo CSS ausente, sem correção neste escopo.

## Autenticação e E2E real

A orientação do proprietário foi aplicada ao acesso de QA em DEV sem exigir aplicativo autenticador. O backend só permite a exceção para o e-mail exato configurado, perfil Spring `dev` sem `hml`, `prd` ou `test`, IP de origem `127.0.0.1`, backend preso a `127.0.0.1` e datasource local `127.0.0.1:5434/nerisys`. MFA segue obrigatório fora desse caminho; ações críticas continuam sujeitas ao step-up. A UI sem MFA também exige `NODE_ENV=development` e flag local explícita.

A primeira tentativa real identificou submissão antes da hidratação React, que enviava campos pela URL. A correção mantém o botão desativado até o cliente estar interativo e define o formulário como POST. O E2E final confirmou POST de login, ausência de campo MFA para a conta allowlisted, dashboard e auditoria com respostas HTTP 200. O banco registrou dois eventos `LOGIN_DEV_SEM_MFA` bem-sucedidos. O teste de persistência/auditoria também validou a sessão e a leitura do evento no PostgreSQL. As duas sessões de teste foram revogadas; a conta Superadministrador sintética permanece ativa apenas neste DEV local e seus dados de acesso continuam no arquivo privado ignorado pelo Git.

## Resultado das verificações

| Verificação | Resultado observado | Limite |
| --- | --- | --- |
| Backend: `bash scripts/dev/test-backend.sh -Dtest='Backoffice*Test'` | 68 aprovados | Não cobre todas as regras de domínio das 34 telas. |
| Playwright mockado (`playwright.backoffice.config.ts`) | 29/29 aprovados no lote anterior | Mock não comprova integração nem persistência. |
| Playwright real DEV (`scripts/dev/test.sh --codex-cloud --backoffice-only --skip-stripe-health`) | 2/2 aprovados: login/dashboard e sessão/auditoria | Smoke autenticado; sem CRUD integral, cenários negativos ou duas oficinas. |
| Backoffice lint / typecheck | 0 erros e 0 avisos; TypeScript aprovado | Cobertura estática apenas. |
| Backoffice build | Aprovado; 25 rotas técnicas, incluindo `/icon.svg` | Build não substitui homologação funcional. |
| Shell scripts | `bash -n` aprovado; `git diff --check` sem erros | — |
| Inspeção visual | Dashboard e auditoria a 1440 px; drawer a 390/320 px; sem overflow; Escape fecha e devolve foco | Não cobre todas as telas nem WCAG 2.2 AA. Ícone SVG também removeu o 404 de `/favicon.ico`. |
| Health / dados | API, Backoffice, PostgreSQL e Flyway saudáveis; migrations aplicadas até V403 | Não atesta integridade de todas as tabelas/dados nem HML. |

Relatório Playwright local: `FrontEnd/test-results/backoffice-dev/results.json` e `FrontEnd/playwright-report/backoffice-dev/`. Esses artefatos são locais/ignorados pelo Git. Capturas visuais desta inspeção ficaram em `/tmp/neritech-backoffice-visual/` e não contêm credenciais de usuário real.

## Inventário das 34 telas alvo

`PENDENTE` significa que a tela não foi integralmente homologada. A existência de uma rota ou o sucesso do smoke E2E não a aprova. As 19 rotas existentes seguem pendentes; ausência de rota dedicada não prova ausência de serviço/backend.

| ID | Tela aprovada | Rota identificada | Status | Evidência / lacuna atual |
| --- | --- | --- | --- | --- |
| BO-T01.01 | Visão geral | `/` | PENDENTE | Dashboard real e métricas consultados no smoke; fórmulas, estados e critérios completos pendentes. |
| BO-T02.01 | Gerenciar empresas | `/empresas` | PENDENTE | Página e detalhe existem; 3 abas AS-IS frente a 8 alvo; CRUD, regras e perfis pendentes. |
| BO-T02.02 | Usuários das oficinas | `/usuarios/oficinas` | PENDENTE | Rota existe; autorização e jornadas de suporte ainda sem teste. |
| BO-T03.01 | Visão geral comercial | — | PENDENTE | Sem rota dedicada; métricas aparecem parcialmente no dashboard. |
| BO-T03.02 | Avaliações gratuitas | — | PENDENTE | Sem rota dedicada; critérios de trial e dados a reconciliar. |
| BO-T03.03 | Conversões | — | PENDENTE | Sem rota dedicada; funil e definição de conversão a aprovar. |
| BO-T04.01 | Gerenciar assinaturas | `/assinaturas` | PENDENTE | Rota existe; fluxo completo e efeitos em billing pendentes. |
| BO-T04.02 | Planos e preços | `/assinaturas/planos` | PENDENTE | Consulta existe; edição, versionamento e sincronização não comprovados. |
| BO-T04.03 | Eventos e conciliação Stripe | `/assinaturas/eventos` | PENDENTE | Eventos e reprocessamento ainda sem validação integrada Stripe. |
| BO-T05.01 | Visão geral financeira | — | PENDENTE | `/financeiro` não comprova visão gerencial dedicada. |
| BO-T05.02 | Contas a pagar e receber | — | PENDENTE | Sem rota dedicada; separar finanças da plataforma e das oficinas. |
| BO-T05.03 | Movimentações financeiras | — | PENDENTE | Sem rota dedicada; regras contábeis/categorias aguardam especificação. |
| BO-T05.04 | Faturas e pagamentos | `/financeiro` | PENDENTE | Consulta existe; reconciliação e ciclo completo não testados. |
| BO-T06.01 | Catálogo de veículos | `/catalogo` | PENDENTE | Página compilada; licença, atributos, importação e mídia não homologados. |
| BO-T06.02 | Atualizações de catálogo | `/catalogo/atualizacoes` | PENDENTE | CSV/estado de atualização pendentes de fonte autorizada e idempotência. |
| BO-T06.03 | Importações | `/catalogo/importacoes` | PENDENTE | Histórico existe; retentativa, falha e idempotência não testadas. |
| BO-T07.01 | Site institucional | — | BLOQUEADO | BO-02 mantém escopo pendente; sem decisão para CMS/escopo administrativo. |
| BO-T07.03 | Comunicações | `/comunicacao` | PENDENTE | Rota existe; envio externo permanece desabilitado e templates não reconciliados. |
| BO-T07.04 | Analytics | — | PENDENTE | Sem rota dedicada; GA4 e consentimento aguardam reconciliação. |
| BO-T08.01 | Monitoramento | `/monitoramento` | PENDENTE | Página existe; alertas, saúde e integrações não homologados. |
| BO-T08.02 | Integrações | `/integracoes` | PENDENTE | Estados exibidos; conectividade e tratamento de falhas não validados. |
| BO-T08.03 | Processamentos | — | PENDENTE | Sem rota central; jobs existentes ainda não mapeados à tela alvo. |
| BO-T08.04 | Links úteis | — | PENDENTE | Sem rota; catálogo e autorização aguardam especificação. |
| BO-T09.01 | Central de relatórios | `/relatorios` | PENDENTE | Categorias/CSV não comprovam 52 relatórios e exportações alvo. |
| BO-T10.01 | Documentos jurídicos | — | PENDENTE | Sem rota dedicada; modelos e publicação jurídica aguardam mapeamento. |
| BO-T10.02 | Histórico de aceites | — | PENDENTE | Sem rota dedicada; fonte, retenção e acesso pendentes. |
| BO-T10.03 | Privacidade e LGPD | — | PENDENTE | Sem rota dedicada; solicitações e controles não mapeados. |
| BO-T11.01 | Dados da empresa | — | PENDENTE | Sem rota dedicada; dados societários não validados. |
| BO-T11.02 | Administradores | `/usuarios` | PENDENTE | Lista, sessão e perfis existem; convite/recuperação e matriz de acesso pendentes. |
| BO-T11.03 | Perfis e permissões | `/usuarios/perfis` | REPROVADO | Divergência comprovada: 7 perfis/18 permissões técnicos frente aos 9 perfis BO-17. Não atribuir grants por inferência. |
| BO-T11.04 | Auditoria | `/auditoria` | PENDENTE | E2E real consultou sessão e dois acessos DEV; cobertura, integridade e retenção continuam abertas. |
| BO-T11.05 | Configurações | `/administracao` | PENDENTE | Feature flags existem; catálogo de parâmetros e proteção de operações críticas pendentes. |
| BO-T11.06 | Configurações de e-mail | — | PENDENTE | Sem rota dedicada; configuração SMTP protegida aguarda especificação. |
| BO-T11.07 | Modelos de mensagens | `/comunicacao/modelos` | PENDENTE | Rota abre a aba existente; 40 modelos e envio externo não foram homologados. |
| BO-T07.02 | Blog — registro histórico excluído | — | NÃO APLICÁVEL | BO-12 revogou Blog em 09/12/2026; preserva-se a linha histórica, sem implementar nem contar entre as 34 telas vigentes. |

Contagem do inventário: 34 alvos vigentes (19 com rota identificada, 14 sem rota dedicada, 1 bloqueado por decisão) e uma linha histórica `NÃO APLICÁVEL`. Não há GO de produto por contagem de rotas.

## Aplicabilidade das 42 seções

| Nº | Seção | Status | Evidência ou pendência |
| --- | --- | --- | --- |
| 01 | Identificação da atividade | APROVADO | Alvo, branch, SHA base, decisões BO e 34 telas vigentes identificados. |
| 02 | Perfil profissional | APROVADO | Competências React/Next, Spring, PostgreSQL/Flyway, QA, segurança e UX aplicadas a este recorte. |
| 03 | Diretrizes de execução | APROVADO | Apenas DEV local; sem Trello, sem dados reais, sem alteração fora do escopo necessário, sem HML/PRD. |
| 04 | Verificação e inicialização do DEV | APROVADO | PostgreSQL real, Flyway V403, API/Backoffice health, conta QA sintética e Playwright real verificados. |
| 05 | Engenharia reversa completa | PENDENTE | Falta rastrear todas as 34 telas de UI até controller, serviço, DTO, banco e decisão. |
| 06 | Inventário de funcionalidades | PENDENTE | Campos, ações, abas, estados e botões por tela ainda não estão catalogados. |
| 07 | Matriz de rastreabilidade | PENDENTE | Requisitos/RN/RNF e critérios por controle ainda sem catálogo integral. |
| 08 | Regras de negócio automotivas | PENDENTE | Aplicabilidade às telas de catálogo/empresa requer revisão; não inferir regras de oficina. |
| 09 | Campos | PENDENTE | Validação campo a campo das telas alvo não concluída. |
| 10 | Documentos brasileiros | PENDENTE | Máscaras e validações de CNPJ/CPF e outros documentos não percorridas integralmente. |
| 11 | CRUD | PENDENTE | Fluxos de inclusão, edição, consulta e exclusão/inativação não testados por tela. |
| 12 | Botões e ações | PENDENTE | Não houve inspeção funcional de todas as ações e estados. |
| 13 | Pesquisa, filtros e tabelas | PENDENTE | Contratos, filtros, paginação, ordenação e vazios não testados tela a tela. |
| 14 | Ciclo de vida dos registros | PENDENTE | Transições e estados de assinatura, importação, conta e publicação incompletos. |
| 15 | Fluxos entre módulos | PENDENTE | Integrações empresas, billing, catálogo, financeiro, comunicações e jurídico sem jornada completa. |
| 16 | Jornadas ponta a ponta | PENDENTE | Dois smoke tests reais aprovados; jornadas de negócio completas ainda ausentes. |
| 17 | Impactos dependentes | PENDENTE | Mudanças e efeitos em SaaS/Portal/serviços compartilhados não rastreados por fluxo. |
| 18 | Integridade transacional | PENDENTE | Concorrência, atomicidade e idempotência não verificadas nos domínios. |
| 19 | Backend | PENDENTE | 68 testes Backoffice aprovados; auditoria dos contratos e casos de domínio ainda incompleta. |
| 20 | APIs | PENDENTE | Login/dashboard/auditoria reais responderam; contratos dos outros endpoints não mapeados. |
| 21 | PostgreSQL e Flyway | PENDENTE | V403 e 48 migrations validadas; schema, constraints, RLS/tenant e integridade por domínio faltam. |
| 22 | Arquitetura e qualidade de código | PENDENTE | Build e lint verdes; topologia completa, segurança de borda e divergência documental 3002/3003 a resolver. |
| 23 | Segurança | PENDENTE | Exceção local no MFA comprovada e restrita; autorização por ação, CSRF, recuperação, step-up e configuração HML/PRD pendentes. |
| 24 | Usuários, cargos e permissões | REPROVADO | Divergência entre os 7 perfis/18 direitos encontrados e 9 perfis BO-17; matriz granular sem decisão final. |
| 25 | Isolamento multiempresa | PENDENTE | Testes negativos/positivos entre duas oficinas e limites do admin global não executados. |
| 26 | LGPD e auditoria | PENDENTE | Acesso e evento de login consultados; minimização, retenção, integridade e cobertura dos eventos pendentes. |
| 27 | UX/UI e Design System | PENDENTE | Revisão visual limitada a dashboard/auditoria/nav; adoção DS-01–16/16.1 e shadcn/ui por tela sem auditoria. |
| 28 | Tipografia | PENDENTE | Escalas, pesos e estados tipográficos não reconciliados com o DS. |
| 29 | Formulários, modais e drawers | PENDENTE | Drawer do shell verificado; formulários/modais/drawers das telas restantes não auditados. |
| 30 | Feedback e estados da interface | PENDENTE | Loading/empty/error/success e acessibilidade de mensagens não validados por tela. |
| 31 | Responsividade | PENDENTE | Drawer medido a 320/390 px sem overflow; 34 telas e 768/1440 px não cobertas integralmente. |
| 32 | Acessibilidade | PENDENTE | Escape fecha e devolve foco; WCAG 2.2 AA, axe e teclado em todos os controles pendentes. |
| 33 | Performance | PENDENTE | Sem auditoria de Web Vitals, consultas, payloads ou carga. |
| 34 | Integrações externas | PENDENTE | Stripe, catálogo/FIPE, SMTP, analytics e provedores não tiveram E2E real. |
| 35 | Relatórios e exportação | PENDENTE | CSV/52 relatórios, formatos, autorização e conteúdo não foram homologados. |
| 36 | Playwright — autenticação e organização | PENDENTE | Login real sem MFA no DEV e duas rotas autenticadas aprovadas; organização/escopo e cobertura total ainda faltam. |
| 37 | Seleção de testes | PENDENTE | Suítes selecionadas e executadas; seleção por requisito/risco/controle não foi completada. |
| 38 | Massa e cenários negativos | PENDENTE | Conta sintética de QA usada; faltam perfis diversos, duas oficinas e negativos. |
| 39 | Correção e regressão | PENDENTE | Corrigidos o submit pré-hidratação e o ícone 404; regressão integral das 34 telas não executada. |
| 40 | Evidências e relatórios | APROVADO | Este registro separa evidência executada, mock e pendência; Playwright JSON/HTML gerados no DEV sem dados reais. |
| 41 | Critérios e checkpoint | APROVADO | Checkpoint NO-GO, bloqueios e próximos passos registrados sem percentual indevido. |
| 42 | Relatório final, parecer e commit | APROVADO | Parecer e matriz consolidados; commit validado `184020e19b0c1bc71718c58a752cf6ea8aab7b80` na branch `neritech/master`; promoção bloqueada pelo NO-GO global. |

## Próximo passo

Resolver formalmente a divergência BO-17 dos perfis e da matriz granular; definir o escopo do Site; priorizar as 14 telas sem rota com RF/RN/RNF/CT aprovados; completar o catálogo de controles para os 42 tópicos e homologar cada controle com evidência real. Reexecutar regressões pertinentes e só então recalcular aprovação sobre o denominador de controles aplicáveis. O resultado DEV não prova HML/PRD nem autoriza promoção.
