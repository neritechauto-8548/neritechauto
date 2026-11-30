# DEV

O profile Spring `dev` é o único profile de desenvolvimento e é usado tanto no computador local quanto no Codex Cloud. Ambos devem apontar para o mesmo PostgreSQL DEV hospedado no Supabase. O profile `codex` e o banco local exclusivo do Codex foram descontinuados; não use um banco local como fallback.

O contrato compartilhado de variáveis está em [`.env.example`](../../../.env.example). Copie-o para `.env.dev` (ignorado pelo Git) e preencha com credenciais DEV autorizadas. A configuração exige host Supabase Direct Connection ou Supavisor Session Pooler na porta 5432, identidade explícita de banco e TLS `verify-full`. O backend mantém Flyway habilitado e Hibernate em `validate`.

Não execute migrations automaticamente ao subir os serviços. A inicialização valida o histórico Flyway e interrompe o backend se houver migrations pendentes. Para aplicar migrations, `scripts/dev/migrate.sh --confirm-dev` valida a identidade do banco, cria e verifica um backup fora do Git e só então executa Flyway. Não usar `clean`, `baseline`, `repair`, DROP, TRUNCATE ou reset global no DEV compartilhado.

O setup compila o backend e as quatro aplicações sem banco. Com `.env.dev` configurado, `scripts/dev/start.sh` inicia Spring, Angular, Landing Page, Portal do Cliente e Backoffice, todos no DEV. `scripts/dev/health.sh` valida conectividade autenticada, API e frontends; `scripts/dev/stop.sh` encerra somente os processos locais gerenciados.

Limitação conhecida: nesta branch, o Portal do Cliente ainda não tem endpoints de autenticação/histórico do proprietário no backend. O BFF falha fechado com HTTP 503 enquanto `PORTAL_CUSTOMER_*_ENDPOINT` permanecer sem implementação; iniciar a porta 3001 não comprova login ou integração funcional do Portal.

O usuário fictício da empresa QA é criado apenas por `scripts/dev/seed.sh --confirm-dev-qa`, após verificar a identidade da conta reservada. O seed é opt-in e nunca redefine senhas existentes. Playwright autentica o SaaS pelo formulário real com `PLAYWRIGHT_DEV_ADMIN_USER/PASSWORD` e o Backoffice com uma conta de plataforma já provisionada, senha e `PLAYWRIGHT_DEV_BACKOFFICE_TOTP_SECRET`. Sessões ficam em `.auth/` e não são versionadas. A configuração de testes UI mockados do Backoffice é separada e não comprova a integração DEV.

O projeto Supabase, seus grants/Data API, Stripe Sandbox, webhook e dados de desenvolvimento precisam ser identificados e validados na conta autorizada antes de qualquer migração ou homologação integrada. Não registre host, senha, token ou connection string com credenciais neste arquivo.
