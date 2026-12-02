# Scripts do ambiente DEV

O profile da aplicação é `dev` tanto no computador quanto no Codex Cloud. O computador pode usar Supabase por meio do `.env` local; o Codex Cloud usa PostgreSQL 16 em Docker, restrito a `127.0.0.1:5434/nerisys`. Os scripts Cloud ignoram qualquer `.env` do checkout e não tentam conectar ao Supabase.

## Preparar e iniciar

```bash
bash scripts/dev/setup.sh
bash scripts/dev/start.sh --codex-cloud --saas-only
bash scripts/dev/health.sh --codex-cloud --saas-only
```

`setup.sh` prepara Java 21, Maven, Node 22, Yarn, Chromium, dependências e builds das quatro aplicações sem conectar ao banco. O startup Cloud inicializa ou reutiliza o container PostgreSQL 16 fixado por digest, usa uma senha aleatória privada em `.dev/`, limita a porta ao loopback, valida autenticação/UTF-8/`SELECT 1`, cria backup e aplica as migrations existentes via Flyway, inicia o backend e prepara dois tenants QA com autenticação real antes de servir o Angular. O banco e as credenciais ficam em `.dev/`, diretório ignorado pelo Git e com permissões privadas.

`--saas-only` inicia e verifica somente backend e Angular; Landing Page, Portal do Cliente e Backoffice não bloqueiam o SaaS. O comando padrão local continua usando as variáveis do `.env`:

```bash
bash scripts/dev/start.sh
bash scripts/dev/health.sh
bash scripts/dev/stop.sh
```

O startup local não cria nem altera PostgreSQL e continua aceitando o Supabase DEV com TLS verificado. `stop.sh` encerra apenas os processos de aplicação registrados pelos scripts; mantém PostgreSQL e os dados do Cloud intactos.

## Migrations, backup e seed

No Cloud, a inicialização chama Flyway com backup prévio. Para aplicar migrations manualmente no PostgreSQL Cloud:

```bash
bash scripts/dev/migrate.sh --confirm-dev --codex-cloud
```

O backup usa `pg_dump`, é validado por `pg_restore --list` e fica fora do repositório em `/tmp/neritech-dev-backups`. O script bloqueia tabelas sem histórico Flyway; não usa `clean`, `baseline` ou `repair`. No computador, continue usando `bash scripts/dev/migrate.sh --confirm-dev` com `DEV_BACKUP_DIR` privado fora do checkout.

O seed Cloud idempotente cria duas empresas fictícias, administradores com grupo de permissões completas, funcionários, cargos, assinatura de teste e configuração inicial pelas regras/services existentes. Credenciais podem ser consultadas localmente em `.dev/qa-credentials`; não são exibidas em logs nem incluídas no Git. Para reaplicar:

```bash
bash scripts/dev/seed.sh --confirm-dev-qa --codex-cloud
```

## Testes

Os testes backend usam PostgreSQL real efêmero por Testcontainers, profile interno `test`, e removem as conexões configuradas para DEV:

```bash
bash scripts/dev/test-backend.sh
```

Os testes de integração Playwright devem ser executados com Chromium headless, backend e Angular saudáveis e contas QA do `.dev/qa-credentials`. O `test.sh` valida os serviços e executa os testes sem reiniciá-los; passe `--start` somente quando também precisar inicializar o ambiente. Use somente specs integradas existentes; fixtures que alteram dados devem usar as empresas QA. Sessões, screenshots e relatórios ficam em diretórios ignorados pelo Git. Os testes de UI mockados do Backoffice não comprovam autenticação nem persistência.

Exemplo de smoke real sem chamadas Stripe e sem iniciar os outros frontends:

```bash
bash scripts/dev/test.sh --codex-cloud --saas-only --skip-stripe-health \
  tests/00-global/seguranca/session.spec.ts \
  tests/04-clientes/gerenciar-clientes/crud.spec.ts
```

O wrapper legado `FrontEnd/scripts/validar-movimento-diario.cjs` permanece removido porque gravava dados diretamente em tenant fixo; a spec Playwright do relatório continua no projeto e deve ser executada com autenticação e isolamento QA.

Consulte [`docs/engineering/dev-environment.md`](../../docs/engineering/dev-environment.md) para os limites e o contrato dos ambientes.
