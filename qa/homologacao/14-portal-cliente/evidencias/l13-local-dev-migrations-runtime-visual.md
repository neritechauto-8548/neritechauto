# L13 — Continuidade local DEV, migrations, runtime e smoke visual

Data: 08/12/2026
Branch: `neritech/master`
Base publicada: `db38c7717b26f0decb7cc595f2a7276a55877dfc`

## Escopo e ambiente

- Continuidade no perfil local DEV, sem criar banco compartilhado de teste e sem iniciar Docker local.
- Banco existente: `nerisys` em PostgreSQL 15.4 local. Nenhum endpoint HML/PRD foi acessado.
- Backup privado anterior à migração validado com `pg_restore --list` (3.171 entradas); armazenado fora do repositório em `%LOCALAPPDATA%\Temp`. Nenhum dado empresarial foi excluído.
- Preflight somente leitura não encontrou propostas não-draft sem empresa/veículo, órfãos nos dados de reagendamento/lista de espera ou duplicidades dos índices de pátio revisados.

## Banco e backend

- Flyway validou o histórico anterior e aplicou as 17 migrations pendentes, V387–V403, no banco DEV autorizado.
- Verificação pós-migração: schema 403; 48 migrations com sucesso; zero falhas.
- Backend iniciado com perfil `dev`, apontado ao PostgreSQL local, agendamento desabilitado e seeds/importações/bootstrap/reconciliação desabilitados.
- Readiness local em `/api/actuator/health/readiness`: `UP`. Contexto Spring subiu e permanece ativo em `127.0.0.1:8080`.
- CI backend do GitHub no commit base `db38c771`: workflow `48060920494` passou. O commit corrigiu fixtures de testes sem alterar regras de produto.

## Portal e verificação local

- Next local iniciado em `127.0.0.1:3001` com `APP_ENV=dev` e backend local em `127.0.0.1:8080`; arquivos `.env` não foram alterados. A tela exibe selo DEV.
- Dependências já declaradas no lock foram restauradas somente em `node_modules`, verificadas por SRI do lockfile; manifestos e lockfile não mudaram.
- `npm run typecheck`: sucesso.
- `PORTAL_E2E_ISOLATED_BUILD=true npm run build`: sucesso; compilação, TypeScript e geração de 45 páginas concluídos. Saída isolada em `.next-portal-e2e` (ignorada pelo Git), preservando o processo dev.
- Corrigido o ícone ausente com `PortalCliente/app/icon.svg`, usando o ícone de carro Tabler existente e o token azul primário. O build emite a rota estática `/icon.svg`.
- Smoke Playwright local em `/login`: HTTP 200; título correto; foco sequencial por link inicial, e-mail, senha e revelar senha; alternância da senha e link de recuperação renderizados; `GET /api/portal/sessao` respondeu 401 sem cookie, esperado sem autenticação.
- Viewports 320, 360, 390, 430, 768, 1024, 1280, 1440 e 1920 px: sem overflow horizontal; erros de console e respostas HTTP ruins: zero no contexto limpo do reteste.
- Capturas revistas: `evidencias/ui/portal-local-dev-login-1440.png` e `evidencias/ui/portal-local-dev-login-390.png`.
- Acesso autenticado local não foi tentado para evitar criar sessão/dados de teste no banco empresarial DEV.

## Limites e decisão das matrizes

- CT-OPS-001 permanece PENDENTE: o workflow backend do commit base passou, mas a proteção efetiva da branch não foi confirmada (rulesets vazios; endpoint tradicional retornou 403). O check Vercel do Portal no commit base foi reportado como falha; o destino externo não foi aberto e a causa não foi inferida.
- CT-OPS-003 permanece PENDENTE: esta rodada não executou isolamento A/B com fixtures.
- CT-OPS-004 permanece PENDENTE: backup, migrations, readiness e smoke local estão registrados; ainda faltam a validação/limpeza requerida e o smoke de HML.
- CT-UI-006 permanece PENDENTE: a sequência de foco cobriu somente o login, sem estados e overlays das demais superfícies.
- CT-UI-007 permanece PENDENTE: responsividade nos viewports listados foi observada, mas zoom real 200%, contraste claro/escuro completo, leitor de tela e estados auxiliares não foram demonstrados.
- CT-SEC-006 continua BLOQUEADO pela ausência de proxy HML verificável. CT-NOT-005 continua PENDENTE sem produtor de domínio verificável para MANUTENCAO e validação SMTP externa.
- Não há mudança de status de controle nesta rodada. Portal permanece NO-GO para homologação integral; HML e PRD continuam não homologados.
