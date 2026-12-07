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

- L0 e L1-A/B/C concluídos; identidade, sessão, convites, ativação, aceite e ciclo de vínculo estão cobertos por testes em PostgreSQL efêmero.
- L2 em andamento: vínculo é validado contra conta da sessão, estado atual e empresa/cliente; `GET /v1/portal/veiculos` restringe a consulta por ambos os IDs. Nenhuma outra projeção de negócio pode expor dados sem aplicar o mesmo gate.
- **Próximo:** integrar o BFF ao contrato de credencial opaca e contexto, depois ampliar projeções de serviços/início e avançar pelos gates L3–L9 com os contratos e dependências oficiais.
- Em seguida seguir dependências oficiais do Notion L3 orçamento; L4 custódia; L5 agenda; L6 projeções/telas Início, veículos e serviços; L7 documentos; L8 perfil/notificações/privacidade; L9 shell shadcn e jornadas; L10 regressão, acessibilidade, performance, segurança e parecer.
- Critério final: 100% dos CT obrigatórios aplicáveis aprovados com evidência reproduzível. Resultado atual: **NO-GO integral**, 13/170 CT aprovados e 157 pendentes.

## Histórico de atividade

| Data | Lote | Resultado |
| --- | --- | --- |
| 06/12/2026 | L0 | Fonte e baseline confirmadas; ambiente DEV identificado; matriz 170 CT e catálogo de aplicabilidade 42 registrados. |
| 07/12/2026 | L1-A | Implementada base isolada de sessão, login, logout, limitação de tentativas e V387 aditiva; 3 testes MockMvc/PostgreSQL Testcontainers aprovados; CT-ID-027 aprovado. Banco DEV não migrado. |
| 07/12/2026 | L1-B | Implementadas emissão com autorização/tenant/versão, outbox criptografado, validação não consumidora e ativação Argon2id; 2 testes aprovados; CT-ID-004 a 007 aprovados. Não houve envio de e-mail nem migration no DEV. |
| 07/12/2026 | L1-C | Implementados aceite autenticado, suspensão/revogação e reautorização explícita; migration V388 permite revogar convite ainda pendente; 3 testes aprovados; CT-ID-008, 015 e 017 aprovados. |
| 07/12/2026 | L2-A | Gate por vínculo ativo e listagem paginada de veículos sob escopo empresa+cliente; 4 testes da classe de integração passaram; CT-ID-016, CT-ID-029, CT-ISO-001, CT-ISO-004 e CT-ISO-005 aprovados. DEV permanece em V386. |

## Checkpoint atual — 07/12/2026

- **Branch/base:** `neritech/master`; L2-A implementado, validado e comprometido em `74313339`, com o avanço remoto `71d0dfa7` integrado no merge `844f6b14`. Alterações preexistentes não relacionadas continuam preservadas e não entram nos commits Portal.
- **Ambiente:** PostgreSQL DEV local `127.0.0.1:5434/nerisys` permanece em V386 conforme a última verificação registrada. Nesta retomada, a porta local respondeu; nenhum backend, Angular ou Portal foi iniciado, nenhuma migration foi aplicada e nenhuma linha de negócio do DEV foi consultada ou alterada.
- **Banco isolado:** testes usaram PostgreSQL efêmero Testcontainers; Flyway aplicou V387/V388 em cada execução. A primeira execução encontrou parâmetro nulo sem tipo na busca opcional; o SQL foi corrigido com cast explícito. O teste direcionado passou 1/1, a classe `PortalConviteIntegrationTest` passou 4/4 e o reteste pós-merge das duas classes passou 7/7.
- **Código L2-A:** `/v1/portal/oficinas/{idVinculo}/selecionar` valida vínculo ativo pertencente à conta. `GET /v1/portal/veiculos` exige `X-Portal-Vinculo`, revalida sessão/conta/estado/oficina/cliente a cada chamada e consulta por `empresa_id` e `cliente_id`; resposta é paginada e não define campos de observações privadas. Não há detalhe/histórico nem outras projeções ainda.
- **Evidência e matriz:** `evidencias/l2-vinculo-veiculos.md`; 13/170 CT aprovados e 157 pendentes. CT-ID-016, CT-ID-029, CT-ISO-001, CT-ISO-004 e CT-ISO-005 receberam APROVADO com evidência da suíte; os demais continuam pendentes.
- **Pendências:** BFF ainda usa o contrato legado de token/IDs; nenhuma tela do shell Portal 2.0 ou E2E Playwright foi entregue; recuperação de conta e despacho de e-mail/outbox não estão implementados; ainda faltam as projeções de início, agenda, veículos (detalhe/histórico), serviços, orçamento, documentos e conta, além de acessibilidade e regressão final. O outbox permanece sem envio real.
- **Próximo controle:** adaptar BFF e login à credencial opaca sem expô-la ao JavaScript, propagar o vínculo como seletor não confiável e cobrir o fluxo via navegador; seguir em seguida os dados de serviços/início e os lotes oficiais dependentes.
- **Parecer:** NO-GO integral; 13/170 CT aprovados, 157 pendentes. Sem bloqueio de infraestrutura identificado. Nenhum resultado de HML/PRD foi executado ou alegado.
