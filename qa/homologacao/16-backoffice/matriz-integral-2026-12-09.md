# Backoffice — matriz integral de retomada DEV — 09/12/2026

## Parecer

**Status global: NO-GO para homologação integral e promoção.** Esta retomada concluiu uma validação DEV autenticada e uma inspeção limitada da navegação visual; não comprova todas as 34 telas, todos os 42 controles nem a prontidão de HML/PRD. O catálogo de controles por requisito/critério ainda não está fechado, então não há percentual confiável.

### Adendo de 10/12/2026

A consulta real de Assinaturas foi corrigida: `assinaturas_empresas` não possui `moeda`; a moeda agora vem de `planos_assinatura`. A alteração de código está no commit `794df0352cb7c46283eb54c33ad1f4db028b37c8`. O teste do controlador passou (3/3) e o smoke autenticado percorreu as 19 rotas ativas: 19 respostas HTTP 200, zero falhas de API, zero erros de página e zero erros de console. A falha foi corrigida, mas esse smoke continua sem aprovar a homologação funcional das telas. O login real DEV sem MFA e a leitura de sessão/auditoria passaram novamente (2/2); duas sessões sintéticas foram revogadas e o estado privado do navegador removido. O checkpoint atualizado é [checkpoint-2026-12-10.md](checkpoint-2026-12-10.md).

A decisão BO-17 aprova nove perfis administrativos e uma matriz por módulo. A migration V374 iniciou sete perfis e 17 permissões; o DEV atual em V404 mantém sete perfis e 18 permissões cadastradas. A migration V404 removeu vinculações legadas específicas que excediam BO-17; não adicionou grants nem removeu perfis ou definições de permissões. A matriz detalhada por recurso, ação, campo e composição continua sem definição homologada.

**Continuidade de 10/12:** menu simplificado, inventário das 14 telas sem rota classificado como recomendação, grants incompatíveis revogados por V404, 73/73 testes backend e 4/4 testes E2E DEV aprovados. A sessão de QA foi encerrada e o estado de autenticação do navegador removido. O NO-GO global continua vigente.

## Base, escopo e ambiente

- Repositório: `neritechauto-8548/neritechauto`; branch `neritech/master`.
- SHA base desta retomada: `a0dc14c3634c896a52a713c2a86e7660ef842933`. Commit validado nesta retomada: `184020e19b0c1bc71718c58a752cf6ea8aab7b80`.
- Fonte normativa: Notion `03. Backoffice`, decisões BO-01/02/12/17/20; BO-17 aprova nove perfis e limita exceção de MFA ao DEV local, validada no servidor.
- Escopo aprovado: 11 módulos e 34 telas. Blog é uma linha histórica excluída. Na fase inicial, o Site público fica restrito a cadastro, trial, planos e provisionamento; não há CMS, blog, editor visual ou construtor no Backoffice. A tela separada de gestão do Site é recomendada para consolidação com o Site público e as consultas existentes.
- DEV validado: PostgreSQL 16 local em `127.0.0.1:5434/nerisys`, schema `public`; 49 migrations aplicadas, Flyway até V404; API `:8080` e Backoffice `:3002` responderam health checks. Foi usado modo isolado `--backoffice-only`.
- Nenhum HML/PRD ou dado real foi acessado. V404 alterou somente vinculações de permissões no DEV, conforme BO-17; não criou grants, perfis ou regras. O Portal em `:3001` permaneceu fora deste teste isolado; a tentativa de full-stack anterior retornou HTTP 500 por módulo CSS ausente, sem correção neste escopo.

## Autenticação e E2E real

A orientação do proprietário foi aplicada ao acesso de QA em DEV sem exigir aplicativo autenticador. A exceção do backend permanece restrita à conta sintética configurada, perfil Spring `dev` sem `hml`, `prd` ou `test`, IP de origem `127.0.0.1`, backend preso a `127.0.0.1` e datasource local `127.0.0.1:5434/nerisys`. A UI sem MFA também exige `NODE_ENV=development` e flag local explícita.

A primeira tentativa real identificou submissão antes da hidratação React, que enviava campos pela URL. A correção mantém o botão desativado até o cliente estar interativo e define o formulário como POST. O reteste E2E confirmou login/dashboard sem autenticador, ausência de placeholders, grants revogados após V404 e leitura de sessão/auditoria. A sessão foi encerrada com HTTP 204; consulta final mostrou zero sessões ativas e nenhuma falha/bloqueio da conta QA. Os dados de acesso continuam em arquivo privado ignorado pelo Git.

## Resultado das verificações

| Verificação | Resultado observado | Limite |
| --- | --- | --- |
| Backend: `bash scripts/dev/test-backend.sh -Dtest='Backoffice*Test,CatalogoVeiculosCsvParserTest'` | 73 aprovados | Inclui upgrade V403→V404; não cobre todas as regras de domínio das 34 telas. |
| Playwright mockado (`playwright.backoffice.config.ts`) | 29/29 aprovados no lote anterior | Mock não comprova integração nem persistência. |
| Playwright real DEV (`scripts/dev/test.sh --codex-cloud --backoffice-only --skip-stripe-health`) | 4/4 aprovados: login/dashboard, menu, leitura de grants V404 e sessão/auditoria | Smoke autenticado; sem CRUD integral, autorização por endpoint para os nove perfis ou duas oficinas. |
| Backoffice lint / typecheck | 0 erros e 0 avisos; TypeScript aprovado | Cobertura estática apenas. |
| Backoffice build | Aprovado; 25 rotas técnicas, incluindo `/icon.svg` | Build não substitui homologação funcional. |
| Shell scripts | `bash -n` aprovado; `git diff --check` sem erros | — |
| Inspeção visual | Dashboard e auditoria a 1440 px; drawer a 390/320 px; sem overflow; Escape fecha e devolve foco | Não cobre todas as telas nem WCAG 2.2 AA. Ícone SVG também removeu o 404 de `/favicon.ico`. |
| Health / dados | API, Backoffice, PostgreSQL e Flyway saudáveis; migrations aplicadas até V404 (49 no total) | Não atesta integridade de todas as tabelas/dados nem HML. |

Os relatórios e estados temporários do Playwright foram removidos após o reteste; a evidência agregada está registrada neste documento. Capturas visuais desta inspeção foram revisadas em `/tmp/neritech-backoffice-visual/` e removidas.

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
| BO-T07.01 | Site institucional | — | PENDENTE | Recomendação de consolidar a jornada pública de cadastro, trial, planos e provisionamento com Empresas/Assinaturas; sem CMS ou editor no Backoffice. Fluxos públicos ainda requerem homologação. |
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
| BO-T11.03 | Perfis e permissões | `/usuarios/perfis` | REPROVADO | Divergência persiste: 7 perfis técnicos frente aos 9 perfis BO-17. V404 removeu os grants legados especificados, mas não implementa equivalências ou matriz granular. Não atribuir grants por inferência. |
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
| 04 | Verificação e inicialização do DEV | APROVADO | PostgreSQL local, Flyway V404, API/Backoffice health, conta QA sintética e Playwright real verificados. |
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
| 16 | Jornadas ponta a ponta | PENDENTE | E2E de autenticação, navegação e sessão/auditoria aprovados; jornadas de negócio completas ainda ausentes. |
| 17 | Impactos dependentes | PENDENTE | Mudanças e efeitos em SaaS/Portal/serviços compartilhados não rastreados por fluxo. |
| 18 | Integridade transacional | PENDENTE | Concorrência, atomicidade e idempotência não verificadas nos domínios. |
| 19 | Backend | PENDENTE | 73 testes focados no Backoffice/parser passaram, incluindo upgrade V403→V404; auditoria integral dos contratos e casos de domínio ainda incompleta. |
| 20 | APIs | PENDENTE | Login/dashboard/auditoria e leitura de perfis reais responderam; contratos dos outros endpoints não mapeados. |
| 21 | PostgreSQL e Flyway | PENDENTE | V404 e 49 migrations validadas; schema, constraints, RLS/tenant e integridade por domínio faltam. |
| 22 | Arquitetura e qualidade de código | PENDENTE | Build e lint verdes; topologia completa, segurança de borda e divergência documental 3002/3003 a resolver. |
| 23 | Segurança | PENDENTE | Exceção local no MFA comprovada e restrita; V404 removeu grants legados indicados; autorização por ação, CSRF, recuperação, step-up e configuração HML/PRD pendentes. |
| 24 | Usuários, cargos e permissões | REPROVADO | Divergência entre 7 perfis técnicos e 9 perfis BO-17; grants incompatíveis revogados em V404, sem equivalências ou matriz granular aprovada. |
| 25 | Isolamento multiempresa | PENDENTE | Testes negativos/positivos entre duas oficinas e limites do admin global não executados. |
| 26 | LGPD e auditoria | PENDENTE | Acesso e evento de login consultados; minimização, retenção, integridade e cobertura dos eventos pendentes. |
| 27 | UX/UI e Design System | PENDENTE | Menu simplificado e inspecionado em 1440×1000/390×844; dashboard/auditoria têm evidências visuais anteriores. Adoção DS-01–16/16.1 e shadcn/ui nas 19 rotas ainda sem auditoria. |
| 28 | Tipografia | PENDENTE | Escalas, pesos e estados tipográficos não reconciliados com o DS. |
| 29 | Formulários, modais e drawers | PENDENTE | Drawer do shell verificado; formulários/modais/drawers das telas restantes não auditados. |
| 30 | Feedback e estados da interface | PENDENTE | Loading/empty/error/success e acessibilidade de mensagens não validados por tela. |
| 31 | Responsividade | PENDENTE | Drawer medido a 320/390 px sem overflow; 34 telas e 768/1440 px não cobertas integralmente. |
| 32 | Acessibilidade | PENDENTE | Escape fecha e devolve foco; WCAG 2.2 AA, axe e teclado em todos os controles pendentes. |
| 33 | Performance | PENDENTE | Sem auditoria de Web Vitals, consultas, payloads ou carga. |
| 34 | Integrações externas | PENDENTE | Stripe, catálogo/FIPE, SMTP, analytics e provedores não tiveram E2E real. |
| 35 | Relatórios e exportação | PENDENTE | CSV/52 relatórios, formatos, autorização e conteúdo não foram homologados. |
| 36 | Playwright — autenticação e organização | PENDENTE | Login real sem autenticador no DEV e quatro testes reais aprovados (login/dashboard, navegação, grants, sessão/auditoria); organização/escopo e cobertura total ainda faltam. |
| 37 | Seleção de testes | PENDENTE | Suítes selecionadas e executadas; seleção por requisito/risco/controle não foi completada. |
| 38 | Massa e cenários negativos | PENDENTE | Conta sintética e teste de serviço negando operador sem permissão; faltam perfis diversos, duas oficinas, negativos multiempresa e testes HTTP por endpoint. |
| 39 | Correção e regressão | PENDENTE | Corrigidos o submit pré-hidratação e o ícone 404; regressão integral das 34 telas não executada. |
| 40 | Evidências e relatórios | APROVADO | Este registro separa evidência executada, mock e pendência; artefatos temporários do Playwright foram removidos após o reteste. |
| 41 | Critérios e checkpoint | APROVADO | Checkpoint NO-GO, bloqueios e próximos passos registrados sem percentual indevido. |
| 42 | Relatório final, parecer e commit | APROVADO | Parecer e matriz consolidados; commit validado `184020e19b0c1bc71718c58a752cf6ea8aab7b80` na branch `neritech/master`; promoção bloqueada pelo NO-GO global. |

## Reconciliação das 14 telas sem rota — 10/12/2026

As 14 telas foram avaliadas individualmente (14/14). A classificação abaixo é uma recomendação de implantação para a fase inicial e não revoga telas ou requisitos aprovados. As três capacidades jurídicas continuam necessárias; sua consolidação e seus critérios detalhados dependem de decisão jurídica/empresarial. Nenhuma nova rota, API, permissão ou tabela foi criada nesta etapa.

| ID | Tela sem rota | Classificação recomendada | Equivalente/destino simples | Necessidade inicial, complexidade e dependências |
| --- | --- | --- | --- | --- |
| BO-T03.01 | Visão geral comercial | Consolidável | Dashboard `/` | O dashboard já apresenta empresas, avaliações, cadastros e indicadores comerciais disponíveis. Complexidade baixa; não duplicar métricas sem fórmulas e critérios aprovados. |
| BO-T03.02 | Avaliações gratuitas | Consolidável | Filtro “Em avaliação” em `/assinaturas`, indicador no dashboard e detalhe da empresa | A jornada de trial é pública e provisionada pelo Site/backend; o Backoffice já consulta seu estado. Complexidade baixa; sem ação administrativa de trial adicional aprovada. |
| BO-T03.03 | Conversões | Funcionalidade futura | Eventual indicador no dashboard | Não há definição aprovada de conversão, origem, janela, deduplicação ou atribuição. Complexidade média/alta; analytics e consentimento precisam ser decididos antes. |
| BO-T05.01 | Visão geral financeira | Consolidável | Dashboard e `/financeiro` | Indicadores e pagamentos da plataforma já estão distribuídos entre as duas superfícies. Complexidade baixa; evitar terceiro painel duplicado. |
| BO-T05.02 | Contas a pagar e receber | Funcionalidade futura | Fora do Backoffice inicial até decisão financeira | Billing de assinaturas não é um razão contábil da NERITECH AUTO nem das oficinas. Faltam plano de contas, origem, conciliação, responsáveis e integração contábil. Complexidade alta. |
| BO-T05.03 | Movimentações financeiras | Funcionalidade futura | `/financeiro` para faturas/pagamentos da plataforma; eventos em `/assinaturas/eventos` | Não há livro-caixa ou regras contábeis aprovadas. Complexidade alta; não misturar recebimentos Stripe com contas da operação interna. |
| BO-T07.01 | Site institucional | Consolidável | Site público + `/empresas`, `/assinaturas` e `/assinaturas/planos` | O Backoffice acompanha cadastro, trial, planos, assinatura e provisionamento; conteúdo público permanece no Site. Sem CMS, blog, editor visual ou construtor. Complexidade baixa para a consolidação; publicação de oferta continua sujeita à aprovação comercial. |
| BO-T07.04 | Analytics | Funcionalidade futura | Nenhuma tela no MVP | Provedor, eventos, finalidade e consentimento não foram aprovados nem homologados. Complexidade alta; não é necessária à administração inicial da plataforma. |
| BO-T08.03 | Processamentos | Consolidável | `/monitoramento`, `/integracoes` e `/assinaturas/eventos` | Monitoramento já consulta filas e webhooks persistidos; eventos falhos têm superfície própria. Complexidade baixa/média; reprocessamento continua restrito ao fluxo autorizado. |
| BO-T08.04 | Links úteis | Redundante | Navegação existente e documentação oficial | Não há catálogo, responsável, regra de acesso ou API aprovada. Uma página de links repetiria a navegação; não criar armazenamento ou manutenção de URLs. |
| BO-T10.01 | Documentos jurídicos | Obrigatória para o lançamento (capacidade jurídica) | Conteúdo legal público versionado; eventual painel jurídico mínimo, sem CMS | Termos e políticas já são publicados no Site e o trial registra versão aceita; não há gestão administrativa comprovada. Complexidade média; aprovação jurídica, versionamento e vigência precisam ser definidos. |
| BO-T10.02 | Histórico de aceites | Obrigatória para o lançamento (evidência de aceite) | Registro persistido existente; consulta mínima dentro de Jurídico ou detalhe da empresa | A tabela de aceites existe, sem endpoint administrativo identificado. Complexidade alta por conter dados pessoais; acesso, campos, retenção e auditoria precisam de critérios aprovados. |
| BO-T10.03 | Privacidade e LGPD | Obrigatória para o lançamento (processo mínimo de privacidade) | Fluxo jurídico mínimo consolidado, sem suíte ampla de governança | A política pública existe, mas não foi identificado fluxo administrativo de solicitações. Complexidade média/alta; finalidade, responsável, atendimento, retenção e exclusão precisam de decisão jurídica. |
| BO-T11.01 | Dados da empresa | Consolidável | Administração, se houver fonte oficial única | Não há rota/API de dados corporativos identificada; a rota atual de Administração trata feature flags. Complexidade média; aprovar fonte e campos antes de persistir para não criar dados societários divergentes. |

### Efeito aplicado e limites

- O menu deixou de exibir os 14 itens inativos sem rota. As 19 rotas existentes, os 34 alvos aprovados, suas permissões e os registros da matriz foram preservados. A mudança remove placeholders de navegação; não elimina requisitos, implementações nem controles jurídicos.
- As seis telas classificadas como consolidáveis já apontam para superfícies existentes, mas essas superfícies seguem `PENDENTE` de homologação funcional. A classificação não transforma um HTTP 200 em aceite de produto.
- Quatro telas ficam para fase futura, uma foi marcada redundante, e três capacidades jurídicas foram mantidas como obrigatórias. Nenhuma tela foi classificada como desnecessária para apagar um requisito.
- Pendências de aprovação: catálogo de métricas/conversão; eventual contabilidade interna; provedor/consentimento de analytics; publicação e vigência jurídica; acesso e retenção de aceites; processo de solicitações de privacidade; fonte oficial dos dados da empresa. Enquanto isso, não criar permissões, workflow, política de retenção ou schema por inferência.
- Blog segue `NÃO APLICÁVEL` no Backoffice por BO-12. Esta alteração não muda rotas nem conteúdos do Site público.

## Perfis administrativos — reconciliação BO-17 e DEV

BO-17 continua sendo a fonte aprovada dos nove perfis. O quadro abaixo reproduz somente os níveis de módulo da decisão (`G` = gestão no escopo; `L` = leitura limitada; `—` = sem acesso); não define permissões por ação, recurso ou campo.

| Perfil aprovado | Início | Empresas | Comercial | Assinaturas | Financeiro | Catálogos | Marketing | Operações | Relatórios | Jurídico | Administração |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Superadministrador | G | G | G | G | G | G | G | G | G | G | G |
| Diretoria | L | L | L | L | L | L | L | L | L | L | — |
| Comercial | L | G | G | G | — | — | — | — | L | — | — |
| Financeiro | L | L | — | L | G | — | — | — | L | — | — |
| Marketing | L | — | L | — | — | — | G | — | L | — | — |
| Suporte | L | L | — | L | — | — | — | L | — | — | — |
| Operações e tecnologia | L | — | — | — | — | G | — | G | L | — | — |
| Jurídico | L | L | — | L | — | L | — | — | L | G | — |
| Auditor | L | L | L | L | L | L | L | L | L | L | L |

### Implementação observada

O banco DEV em V404 contém sete códigos de perfil (`SUPERADMINISTRADOR`, `ADMINISTRADOR`, `FINANCEIRO`, `SUPORTE`, `GESTOR_CATALOGO`, `OPERACOES`, `AUDITOR`) e 18 definições de permissão. O seed V374 trazia 17 definições; a contagem 18 já havia sido observada no DEV antes desta continuidade. As atribuições efetivas agora têm estes totais: `SUPERADMINISTRADOR` 18, `ADMINISTRADOR` 0, `FINANCEIRO` 5, `SUPORTE` 4, `GESTOR_CATALOGO` 4, `OPERACOES` 4 e `AUDITOR` 11.

| Perfil implementado | Reconciliado com BO-17 | Diferença observada |
| --- | --- | --- |
| SUPERADMINISTRADOR | Correspondência nominal | Mantém 18 atribuições; autorização real ainda depende de teste por endpoint/ação. |
| FINANCEIRO | Correspondência nominal | V404 removeu `assinaturas.editar`; restam cinco atribuições. O alcance de gestão de BO-17 não está implementado como matriz detalhada aprovada. |
| SUPORTE | Correspondência nominal | V404 removeu `comunicacao.editar`, `auditoria.visualizar` e `usuarios.visualizar`; restam quatro atribuições. O recorte de leitura de BO-17 ainda exige validação por endpoint. |
| AUDITOR | Correspondência nominal | Tem 11 atribuições; leitura somente deve ser comprovada também nos endpoints de escrita. |
| ADMINISTRADOR | Sem equivalência segura | V404 revogou todas as atribuições desse perfil, que permanece com zero grants. Não mapear automaticamente à Diretoria. |
| GESTOR_CATALOGO | Sem equivalência segura | Tem quatro atribuições e continua sendo um recorte técnico de catálogo; não equivale ao conjunto aprovado para Operações e tecnologia. |
| OPERACOES | Sem equivalência segura | V404 removeu `empresas.visualizar`; restam quatro atribuições. Ainda não equivale ao conjunto aprovado para Operações e tecnologia. |

Comercial, Marketing e Jurídico não têm perfis implementados com equivalência comprovada. A decisão de manter nove perfis segue vigente; não há evidência que justifique fundir funções ou remover segregação nesta fase. O alvo técnico recomendado é manter os nove perfis oficiais e traduzir cada `G/L/—` em regras de recurso/ação aprovadas, com negação padrão. Não conceder permissões por similaridade de nome.

| Verificação de perfis | Resultado desta continuidade |
| --- | --- |
| Perfis oficiais avaliados | 9/9 reproduzidos da matriz BO-17 |
| Perfis técnicos avaliados | 7/7 comparados com BO-17 |
| Cobertura da análise comparativa | 16/16 perfis avaliados; isso não é taxa de implementação nem de homologação |
| Permissões/grants alterados | V404 revogou atribuições legadas incompatíveis; 0 grants novos e 0 definições de permissão removidas |
| Posição de lançamento | Nenhum dos nove perfis foi removido; manter o NO-GO de autorização até fechar testes positivos e negativos por endpoint |

### Evidência de autorização e navegação — 10/12/2026

- `BackofficeAdminAccessServiceTest`: 7/7 aprovados. Cobrem mutação autorizada e auditoria, negação de operador sem direito de administração, proteção do último superadministrador e bloqueio de autogerenciamento. São testes de serviço, não substituem testes HTTP com cada perfil.
- Suíte backend focada (`Backoffice*Test` e parser de catálogo): 73/73 aprovados; inclui a cobertura acima e upgrade de V403 a V404 em PostgreSQL efêmero. Não é uma homologação de integração dos 19 fluxos ou dos nove perfis.
- Playwright DEV: 4/4 aprovados com autenticação real; cobrem login/dashboard, rotas e permissões do menu, grants efetivos após V404 e leitura de sessão/auditoria. O autenticador não é exigido no fluxo QA DEV.
- TypeScript, ESLint e build Next aprovados; inspeção visual do menu em desktop e drawer mobile. V404 removeu somente atribuições de permissões; não alterou definições de permissão, rotas, APIs ou perfis.
- A sessão criada no E2E final foi revogada por logout HTTP 204; consulta posterior mostrou zero sessões QA ativas e o estado temporário do navegador foi removido.

## Próximo passo

Concluir a inspeção funcional das 19 rotas existentes contra RF/RN/RNF aprovados; definir com Jurídico os três controles essenciais e os dados corporativos; executar testes positivos e negativos por perfil/endpoint após a matriz de recursos/ações ser aprovada; completar o catálogo de controles para as 42 seções. Reexecutar regressões pertinentes e só então calcular aprovação sobre o denominador integral aplicável. O resultado DEV não prova HML/PRD nem autoriza promoção.
