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

- L0 pré-voo/documental concluído. L0-E: metadados DEV identificados; comparação física inicial confirmou ausência de schema Portal.
- **Próximo:** iniciar/reutilizar backend e completar L1 (inventário e contratos) e L2 (identidade, sessão, vínculo e autorização) com migrations aditivas e testes isolados. Nenhuma tela pode exibir dados de oficina antes do gate L2.
- Em seguida seguir dependências oficiais do Notion L3 orçamento; L4 custódia; L5 agenda; L6 projeções/telas Início, veículos e serviços; L7 documentos; L8 perfil/notificações/privacidade; L9 shell shadcn e jornadas; L10 regressão, acessibilidade, performance, segurança e parecer.
- Critério final: 100% dos CT obrigatórios aplicáveis aprovados com evidência reproduzível. Resultado atual: **NO-GO integral**, 0/170 CT executados.

## Histórico de atividade

| Data | Lote | Resultado |
| --- | --- | --- |
| 06/12/2026 | L0 | Fonte e baseline confirmadas; ambiente DEV identificado; matriz 170 CT e catálogo de aplicabilidade 42 registrados. |
| 07/12/2026 | L1-A | Implementada base isolada de sessão, login, logout, limitação de tentativas e V387 aditiva; 3 testes MockMvc/PostgreSQL Testcontainers aprovados; CT-ID-027 aprovado. Banco DEV não migrado. |
| 07/12/2026 | L1-B | Implementadas emissão com autorização/tenant/versão, outbox criptografado, validação não consumidora e ativação Argon2id; 2 testes aprovados; CT-ID-004 a 007 aprovados. Não houve envio de e-mail nem migration no DEV. |
| 07/12/2026 | L1-C | Implementados aceite autenticado, suspensão/revogação e reautorização explícita; migration V388 permite revogar convite ainda pendente; 3 testes aprovados; CT-ID-008, 015 e 017 aprovados. |

## Checkpoint atual — 07/12/2026

- **Branch/HEAD:** `neritech/master`, L1-A em `b1151d3f`, L1-B em `87668f05`; L1-C está no lote incremental em validação.
- **Ambiente após retomada:** PostgreSQL DEV continua em `127.0.0.1:5434/nerisys`, V386, saudável. O backend Spring, Angular e Portal estavam parados após o reinício do executor. Nenhum serviço foi iniciado nesta etapa e nenhuma migration foi aplicada no DEV.
- **V387/V388 isoladas:** aplicadas com sucesso pelo Flyway no PostgreSQL efêmero Testcontainers. V387 cria as tabelas de identidade; V388 permite revogar um vínculo ainda pendente sem inventar aceite de conta. Nenhum dado de cliente DEV foi consultado ou alterado.
- **Código L1:** cadeia `/v1/portal/**` separada do JWT interno; sessão opaca de 256 bits com apenas digest persistido; Argon2id dedicado para contas externas e BCrypt interno mantido como encoder primário; tentativas falhas persistem em transação separada; tenant interceptor exclui API do Portal. Convites internos validam permissão, tenant, e-mail do cliente e versão; link vai para outbox AES-GCM e nunca para resposta administrativa; ativação consome o convite, aceita o vínculo e inicia sessão.
- **Testes/evidências:** `evidencias/l1a-auth-api.md` (3/3) e `evidencias/l1b-convites-api.md` (2/2). CT-ID-004 a CT-ID-007 e CT-ID-027 aprovados; 5/170 CT aprovados, 165 pendentes. Nenhum CT foi marcado por inferência: API+DB já passaram apenas nos critérios explicitamente cobertos.
- **Limites e pendências:** o outbox ainda está `PENDENTE_ENVIO`; nenhum e-mail foi enviado. Falta despacho protegido do outbox e testes de concorrência, expiração real, bloqueio após limite e E2E. Recuperação de conta não implementada. Nenhuma tela ou E2E Playwright foi implementada ainda. A suspensão está persistida, mas CT-ID-016 segue pendente até um recurso protegido demonstrar bloqueio de dados.
- **Próxima etapa:** hardening dos fluxos de identidade e construir o gate L2 de vínculo em recursos mínimos (sem liberar dados até os testes de isolamento passarem); depois seguir pelos dados das telas.
- **Status global:** NO-GO integral; 8/170 CT aprovados, 162 pendentes. Ainda sem bloqueio de infraestrutura.
