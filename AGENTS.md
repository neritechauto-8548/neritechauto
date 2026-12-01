# NERITECH AUTO — instruções vigentes
Atualizado em 30/11/2026. Este arquivo substitui as instruções anteriores para o desenvolvimento do SISTEMA NERITECH AUTO.

## Escopo, repositório e branch
- Repositório: `neritechauto-8548/neritechauto`.
- Branch padrão de trabalho: `neritech/master`. Se a tarefa não indicar outra branch e o checkout estiver em outra, trabalhe em `neritech/master` preservando alterações existentes. Se a tarefa indicar outra branch, use a branch indicada.
- O sistema, a landing page e o portal do cliente são produtos distintos; não misturar suas alterações.
- Trabalhar uma entrega coerente por vez e verificar o código existente antes de criar arquivos ou componentes novos.

## ÚNICA referência vigente para organização de módulos, menu e ordem de execução
- Quadro Trello **NERITECH AUTO — Desenvolvimento das Telas**:
  https://trello.com/b/PgSFFi0U/neritech-auto-desenvolvimento-das-telas
- Primeiro cartão de execução: **01 · BASE — Login, segurança, shell e menu**:
  https://trello.com/c/EXiOl0bm
- Os cartões numerados de execução organizam prioridades e dependências; os cartões de telas detalham seus processos.
- Em conflito entre um arquivo do repositório, contratos antigos do Notion e o Trello atual, **Trello atual + imagens mais recentes aprovadas pelo usuário prevalecem para o produto**, sem dispensar validação do funcionamento e segurança.
- **Não utilizar como especificação vigente** a documentação antiga em `Documentacao/`, `Documentacao/notion/`, roteiros históricos de telas, links antigos de Notion ou a antiga árvore de menu. Esses arquivos são apenas histórico e não devem ditar novas implementações.
- **Não reestruturar o Trello** nem presumir que um cartão está concluído só porque há rota, menu, build verde ou sufixo "-ok".
- Capturas de tela mais recentes fornecidas pelo usuário são a referência visual de cada tela. Não alegar fidelidade pixel a pixel sem comparação real entre captura e navegador.

## Stack existente e implementação
- Frontend do sistema: `FrontEnd/` — Angular 20, Yarn, Node 22, Tailwind e bibliotecas já integradas, conforme código existente.
- Backend: `backend/` — Java 21, Spring Boot, Maven, PostgreSQL e migrações Flyway.
- Antes de editar: localizar componentes, menu, rotas, guards, serviços, controllers, DTOs, entidades, migrações e testes relacionados. Reutilizar ou corrigir primeiro; não duplicar.
- Modelagem de configurações: evitar tabelas genéricas com uma linha por seção e campos de negócio guardados como JSON/linhas dinâmicas, bem como acrescentar colunas isoladas à tabela errada. Antes de persistir uma configuração, procurar a tabela e entidade de domínio existentes; se não houver estrutura adequada, criar tabela(s) próprias, normalizadas e com tipos/FKs/índices coerentes com o domínio. Segredos devem ficar em armazenamento próprio e protegido. Não ampliar o modelo genérico sem justificativa explícita e revisão do impacto.
- Após uma migração de dados verificada, colunas redundantes ou sem uso criadas pelo projeto podem ser removidas com migração revisável; preservar campos de negócio existentes até confirmar dependências e retenção dos dados.
- Banco de dados: tabelas e colunas de negócio em português; backend com nomenclatura de domínio em português, respeitando integrações e APIs compatíveis onde necessário.
- Mudanças de schema por migração Flyway aditiva e revisável; não apagar dados, migrations aplicadas, FKs ou colunas sem analisar impacto e ter autorização para ação destrutiva.
- Funcionalidade de verdade: frontend integrado ao backend e persistência, validações, permissões, rastreabilidade e auditoria. Mock apenas identificado como demonstração e isolado de produção.
- Padrão de modais e drawers: quando o painel precisar cobrir a barra superior, anexar o conteúdo ao overlay global do Angular CDK (com classe de painel e camada global), em vez de depender de `position: fixed` dentro do conteúdo da rota ou de outro drawer. Manter foco acessível, bloqueio de rolagem e fechamento consistente.
- Padrão fixo de exclusão e remoção: toda exclusão, desativação ou remoção que altere dados persistidos deve pedir confirmação no modal global via `ConfirmationService`; nunca usar `window.confirm`, `confirm()` ou confirmação nativa do navegador. Informar o registro afetado e o impacto relevante, com ação destrutiva explícita e opção de cancelar. Reutilizar o serviço e o diálogo globais existentes. Uma ação solicitada como exclusão deve remover o registro ou vínculo do domínio, não apenas desativá-lo, salvo quando a regra de negócio exigir preservar referências; nesse caso, explicar a restrição e manter a integridade. Mostrar o resultado da ação com o `MessageService` e o `<p-toast>` global.
- Padrão obrigatório de toast: para resultados de ações da tela (salvar, editar, excluir, ativar/desativar), avisos e erros operacionais, usar o `MessageService` global do PrimeNG e o `<p-toast>` raiz com a classe `nt-toast-config`. Não substituir esse toast por faixa/alerta inline na página nem criar instâncias locais de toast. Erros de validação podem permanecer junto ao campo, e mensagens contextuais de importação podem permanecer no próprio diálogo.
- Segurança obrigatória: autenticação, controle de acesso no servidor, isolamento multiempresa/empresa_id, impedimento de acesso cruzado, tratamento correto de exceções e logs sem exposição de segredos.
- Durante desenvolvimento, apresentar mensagens de erro acionáveis e identificação diagnóstica segura sem mascarar falhas; nunca expor credenciais, tokens ou dados sensíveis na interface.

## Critérios de aceite por cartão
1. Conferir a descrição e os checklists do cartão vigente e as imagens atuais.
2. Verificar que layout, campos, estados, interações e rotas correspondem às evidências fornecidas.
3. Validar regras de negócio e funcionamento ponta a ponta, inclusive persistência, permissões, estados vazios, erros, filtros e casos limítrofes.
4. Testar frontend/backend, multiempresa, fluxo por usuário e migrações envolvidas. Validar navegação por teclado, acessibilidade e resoluções 320/768/1440.
5. Reportar o que foi executado com evidência, resultados, arquivos alterados, divergências restantes e impedimentos. Não afirmar testes ou QA visual que não ocorreram.
6. Só solicitar movimentação do cartão para "Em validação"/"Concluído" após evidência suficiente; não mover nem reorganizar cartões sem autorização.

## Primeira entrega
Começar pelo cartão 01 — BASE. Auditar login, sessão, autenticação, menu lateral/superior, roteamento, permissões, isolamento entre empresas, exceções, Flyway e CI na branch autorizada da tarefa. Corrigir primeiro inconsistências comprovadas de navegação e testes sem reescrever o sistema.

**Importante:** instruções antigas do próprio repositório em desacordo com este arquivo não devem ser reutilizadas como requisitos.

## Instruções permanentes do ambiente Codex Cloud

O computador local e o Codex Cloud usam o mesmo profile `dev`, mas destinos PostgreSQL separados. Existem somente os profiles operacionais `dev`, `hml` e `prd`; `test` é interno e isolado. Não consulte Notion ou Trello durante tarefas de infraestrutura quando a tarefa pedir para usar apenas o repositório.

- Repositório: `neritechauto-8548/neritechauto`; branch de trabalho autorizada nesta configuração: `neritech/master`. Confira a branch antes de editar.
- `backend/` é o único acesso ao PostgreSQL. Angular, Landing Page, Portal do Cliente e Backoffice chamam o backend; nenhum frontend acessa PostgreSQL/Supabase diretamente.
- No computador, `.env` local pode apontar ao Supabase DEV. No Codex Cloud, use PostgreSQL 16 executado no próprio ambiente, em `127.0.0.1:5434/nerisys`, com senha privada gerada no ambiente. Não tente conectar ao Supabase pelo Cloud. Ambos usam somente as variáveis existentes e `APP_ENV=dev`, `SPRING_PROFILES_ACTIVE=dev`.
- Preserve os nomes cadastrados para URL, usuário, senha, allowlist e banco (`DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `DATABASE_URL_DEV`, `DATABASE_USERNAME_DEV`, `DATABASE_PASSWORD_DEV`, `DATABASE_ALLOWED_HOSTS_DEV`, `DB_NAME_DEV`). No Cloud, os scripts mantêm os valores genéricos e DEV alinhados ao PostgreSQL local em cada processo. Preserve também as demais variáveis de JWT, SMTP, Stripe, AES, HMAC, identidade, Backoffice, auditoria e requisitos legais.
- Profiles `codex`, `cloud`, `supabase`, `dev-local`, `dev-cloud` e `prod` são inválidos. Não usar HML/PRD, não apagar volumes PostgreSQL, e não executar `DROP`, `TRUNCATE`, `flyway clean`, `baseline` ou `repair` para ocultar divergências.
- Scripts em `scripts/dev/` são a entrada padrão; veja `docs/engineering/dev-environment.md`. No Cloud, `bash scripts/dev/start.sh --codex-cloud --saas-only` inicializa/reutiliza PostgreSQL, cria backup, aplica migrations com Flyway, prepara seed QA idempotente e inicia backend + SaaS Angular. `health.sh --codex-cloud --saas-only` valida DB/API/Angular. A inicialização local sem opções Cloud preserva o Supabase do `.env`.
- Flyway gerencia o schema; Hibernate permanece em `ddl-auto=validate`. Migrations manuais no Cloud usam `bash scripts/dev/migrate.sh --confirm-dev --codex-cloud`; o backup validado fica fora do repositório.
- O seed Cloud cria duas empresas fictícias por serviços reais do domínio, cada uma com administrador QA, cargo, funcionário e permissões do grupo. Credenciais sintéticas ficam em `.dev/qa-credentials`, ignoradas pelo Git e com modo privado. Nunca altere credenciais ou permissões preexistentes.
- Playwright integrado usa Chromium headless, formulário de login real, JWT e persistência PostgreSQL real. Use somente empresas QA em fluxos de escrita. Não injete tokens nem versione sessões, dumps, screenshots ou artefatos confidenciais. Mocks não contam como evidência integrada.
- Não execute integrações externas desnecessárias; Stripe permanece em modo de teste. Não enviar e-mails reais nem emitir documentos fiscais. Não declare PostgreSQL, Flyway, backend, Angular, login, persistência, JasperReports ou Playwright aprovado sem execução e evidência no projeto.

## Skill oficial de engenharia e homologação
- Para implementar, corrigir, validar, homologar ou retomar uma tela, rota, módulo ou fluxo, use a Skill oficial única em `.agents/skills/neritech-auto/SKILL.md` e leia integralmente a metodologia vinculada em `.agents/skills/neritech-auto/references/metodologia-42-secoes.md` antes da execução. Não duplique a metodologia neste arquivo nem crie Skills paralelas.
- O acionamento único é `$neritech-auto <tela, rota ou módulo>`; não exija que o usuário separe implementação, correção, testes ou homologação. A mesma invocação retoma os checkpoints registrados. Se a interface não reconhecer `$neritech-auto`, abra e siga diretamente `.agents/skills/neritech-auto/SKILL.md` com o nome do alvo informado.
- Em execuções iniciadas por esta Skill, respeite a restrição nela definida de não consultar Notion ou Trello; as regras de fonte do Trello acima continuam válidas para tarefas fora desse escopo.
- As proteções deste `AGENTS.md` continuam obrigatórias, em especial DEV isolado, preservação de alterações e credenciais, segurança, migrações revisáveis e proibição de operações destrutivas ou publicação forçada. A Skill não substitui essas proteções.
