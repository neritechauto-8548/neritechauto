# Backoffice — checkpoint de retomada DEV — 09/12/2026

**Estado global: PARCIAL; NO-GO para homologação integral e promoção.** A validação autenticada e visual DEV desta retomada passou nos fluxos executados. As 34 telas e o catálogo de controles das 42 seções não foram integralmente homologados; não há percentual confiável.

**Matriz integral:** [matriz-integral-2026-12-09.md](matriz-integral-2026-12-09.md). Ela discrimina as 34 telas vigentes, uma linha histórica N/A e o status/evidência para cada uma das 42 seções.

**Base:** branch `neritech/master`; SHA base `a0dc14c3634c896a52a713c2a86e7660ef842933`. Preencher SHA de conclusão após o commit desta retomada. Fonte normativa: Notion `03. Backoffice`, BO-02/12/17/20; BO-17 aprova nove perfis e admite exceção de MFA somente em DEV local, validada no servidor.

## Execução atual

- DEV local: PostgreSQL 16 em `127.0.0.1:5434/nerisys`; 48 migrations validadas até V403; API `:8080` e Backoffice `:3002` saudáveis em modo isolado.
- Login DEV sem aplicativo autenticador foi comprovado apenas para o e-mail allowlisted, perfil `dev` sem `hml`/`prd`/`test`, origem `127.0.0.1`, backend preso ao loopback e banco local. A UI sem MFA só aparece com `NODE_ENV=development` e flag local. MFA permanece obrigatório fora dessa exceção; operações críticas continuam com step-up.
- O login real usa POST e o botão aguarda a hidratação React. Playwright confirmou ausência do campo MFA para a conta QA, login, dashboard e auditoria. Foram gravados dois eventos de login DEV sem MFA; as sessões foram revogadas após a captura. A conta sintética Superadministrador segue ativa apenas no DB local, com credenciais privadas ignoradas pelo Git.
- Conciliação de perfis: BO-17 exige nove perfis. Migration V374 iniciou sete perfis/17 permissões; o DB efetivo V403 contém sete perfis/18 permissões. Não foram inferidos grants ou alteradas tabelas/perfis.
- As 19 rotas alvo existentes seguem pendentes de homologação integral; 14 telas não têm rota dedicada e aguardam requisitos e implementação aprovada; Site está bloqueado por escopo; Blog permanece N/A conforme BO-12.

## Evidências executadas

| Verificação | Resultado |
| --- | --- |
| `bash scripts/dev/test-backend.sh -Dtest='Backoffice*Test'` | 68 aprovados. |
| Playwright mockado `playwright.backoffice.config.ts` | 29/29 aprovados, incluindo após a correção do formulário. |
| Playwright real DEV `scripts/dev/test.sh --codex-cloud --backoffice-only --skip-stripe-health` | 2/2 aprovados: login/dashboard e sessão/auditoria via PostgreSQL. |
| Backoffice lint / typecheck | 0 erros/avisos; typecheck aprovado. |
| Backoffice build | Aprovado; 25 rotas, incluindo `/icon.svg`. |
| Shell / diff | `bash -n` aprovado; `git diff --check` aprovado. |
| Inspeção visual DEV | Dashboard/auditoria a 1440 px, drawer a 390/320 px, sem overflow; Escape fecha e restaura foco. O 404 de `/favicon.ico` foi corrigido com ícone SVG e não reapareceu. |
| Health / Flyway | PostgreSQL, API e Backoffice responderam; 48 migrations em V403, sem pendências. |

Os testes reais foram smoke tests autenticados, sem CRUD completo, Stripe, cenários negativos ou duas oficinas. As telas Financeiro, catálogo, comunicação, relatórios e operações não foram integralmente testadas contra integração real. A suíte mockada não prova persistência. O Portal `:3001` teve HTTP 500 por CSS module ausente em uma partida full-stack anterior; permaneceu fora do modo isolado e não foi alterado.

## Bloqueios para GO integral

- Reconciliação BO-17: 7 perfis e 18 permissões atuais frente aos 9 perfis aprovados; falta a matriz granular homologada por recurso/ação/campo e regra de composição.
- 14 telas sem rota dedicada; Site institucional com escopo pendente; Blog excluído por BO-12.
- Engenharia reversa e rastreabilidade requisito→critério→teste, regras, CRUD, transações, integrações, exportações e cobertura das 34 telas ainda incompletas.
- Design System DS-01–16/16.1 e shadcn/ui, WCAG 2.2 AA, autorização por ação, isolamento entre oficinas, negativos, performance e backup/restauração não foram comprovados integralmente.
- Apenas DEV foi usado. HML/PRD não foram acessados nem promovidos. A referência documental de porta 3003 e o serviço atual 3002 ainda precisam ser reconciliados.

## Próximas ações

1. Formalizar BO-17 para os nove perfis e a matriz de privilégios por ação; não conceder grants por inferência.
2. Obter critérios aprovados para as 14 telas pendentes e delimitar Site institucional.
3. Completar o catálogo de controles com denominador verificável e evidência por requisito/ambiente; retestar regressões e acessibilidade.
4. Atualizar este checkpoint com o SHA final e sincronizar o commit sem force push. Qualquer promoção a HML/PRD fica fora desta retomada.

## Histórico

O snapshot anterior está em [checkpoint-2b-historico-2026-12-09.md](checkpoint-2b-historico-2026-12-09.md); suas afirmações de ambiente, autenticação e lacunas são históricas e foram superadas por esta retomada onde indicado.
