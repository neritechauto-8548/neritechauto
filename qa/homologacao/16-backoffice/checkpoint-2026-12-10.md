# Backoffice — checkpoint DEV — 10/12/2026

**Estado global: PARCIAL; NO-GO para homologação integral e promoção.** A consulta de Assinaturas foi corrigida e as 19 rotas atuais passaram pelo smoke autenticado. Isso não homologa as 34 telas nem os controles das 42 seções.

**Matriz:** [matriz-integral-2026-12-09.md](matriz-integral-2026-12-09.md), com adendo de execução de 10/12. **Alteração de código:** `794df0352cb7c46283eb54c33ad1f4db028b37c8` na branch `neritech/master`.

## Execução DEV

- PostgreSQL 16 local em `127.0.0.1:5434/nerisys`, schema `public`, 48 migrations até V403; API `:8080` e Backoffice `:3002` saudáveis.
- O login sem MFA permaneceu restrito ao e-mail sintético allowlisted, perfil `dev`, origem e bind `127.0.0.1` e datasource local. Para este reteste, API, Backoffice e runner foram iniciados com o mesmo valor privado de allowlist.
- Após o E2E real, duas sessões sintéticas foram revogadas no banco DEV e `FrontEnd/playwright/.auth/dev-backoffice.json` foi removido. A conta sintética continua apenas no PostgreSQL local DEV.
- Nenhum acesso a HML/PRD, grants, perfis ou registros de negócio foi alterado. O efeito de teste foi limitado a autenticação, sessões e auditoria da conta sintética.

## Verificações desta retomada

| Verificação | Resultado |
| --- | --- |
| Backend `BackofficeAssinaturasControllerTest` | 3/3 aprovados; regressão verifica que a moeda vem do plano. |
| Playwright real DEV `scripts/dev/test.sh --codex-cloud --backoffice-only --skip-stripe-health` | 2/2 aprovados: login/dashboard sem MFA e leitura de sessão/auditoria. |
| Smoke autenticado das rotas ativas | 19/19 HTTP 200; zero falhas de API, erros de página ou erros de console. Todas seguem pendentes de homologação funcional. |
| Health, PostgreSQL e Flyway | API/Backoffice saudáveis; PostgreSQL autenticado; 48 migrations até V403 sem pendências. |
| `git diff --check` | Aprovado. |

Durante a primeira tentativa após rebuild do backend, o login sem MFA recebeu HTTP 400 porque o processo da API e o runner não estavam usando a mesma allowlist privada. Os serviços foram reiniciados com a configuração DEV alinhada; o login passou em seguida. A rota `/assinaturas` apresentou HTTP 500 no primeiro smoke por referência a `assinaturas_empresas.moeda`; a consulta agora usa `planos_assinatura.moeda`, e o smoke posterior passou sem erros.

## Pendências que mantêm NO-GO

- BO-17 aprova nove perfis; o banco DEV em V403 contém sete perfis e 18 permissões. A matriz granular por recurso, ação, campo e composição continua sem decisão homologada.
- 14 telas alvo não têm rota dedicada; a delimitação do Site institucional segue pendente; Blog permanece histórico N/A por BO-12.
- Ainda faltam requisitos e critérios de aceite por controle, revisão integral das 34 telas, autorização por ação, isolamento multiempresa, fluxos CRUD, integrações reais, acessibilidade WCAG 2.2 AA, performance e critérios completos de regressão.
- Nenhum percentual de conclusão pode ser calculado com o denominador de controles ainda indefinido. Apenas DEV foi validado; não há autorização para promoção.

## Próximos passos

1. Obter a decisão BO-17 detalhada e reconciliar os perfis/permissões sem inferir concessões.
2. Aprovar RF/RN/RNF e critérios para as 14 telas ausentes; definir o escopo do Site institucional.
3. Completar o catálogo de controles, rastrear UI→API→serviço→dados e homologar cada ação com evidência DEV.
4. Só recalcular o parecer depois de executar o conjunto completo de controles aplicáveis; promoção permanece bloqueada até GO formal.
