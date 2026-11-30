# Scripts do DEV compartilhado

Esses scripts gerenciam os serviços locais conectados ao único ambiente DEV compartilhado. Eles não iniciam nem criam PostgreSQL local.

Antes de executar serviços, copie `.env.example` para `.env.dev`, preencha segredos autorizados, instale os pré-requisitos e confirme com `bash scripts/dev/health.sh` que o host/porta/banco apontam ao Supabase DEV. Os scripts protegem o arquivo `.env.dev` com modo `0600` em sistemas POSIX.

```bash
bash scripts/dev/setup.sh
bash scripts/dev/start.sh
bash scripts/dev/health.sh
bash scripts/dev/stop.sh
```

`setup.sh` instala uma versão Node.js 22 fixada e validada por checksum, dependências pelos lockfiles e compila as quatro aplicações, sem conectar ao banco. `start.sh` sobe backend e frontends em 8080/4200/3000/3001/3002 e recusa portas ocupadas por outros processos. `stop.sh` encerra somente os PIDs controlados por este diretório `.dev/`.

O Portal do Cliente é iniciado e servido, mas a autenticação/histórico ainda não estão integrados no backend desta branch. Suas variáveis de endpoint permanecem vazias por segurança e o BFF responde 503; a checagem HTTP da porta 3001 confirma que a interface abriu, não que o login de cliente funcione.

Os testes backend usam outro caminho, isolado do DEV compartilhado: `test-backend.sh` fixa `SPRING_PROFILES_ACTIVE=test`, exige Docker/Testcontainers e remove do processo qualquer URL de banco de teste configurável para iniciar o PostgreSQL efêmero da suíte. Não lê `.env.dev` e não acessa o Supabase DEV:

```bash
bash scripts/dev/test-backend.sh
```

## Operações no banco compartilhado

O startup comum exige que não haja migrations pendentes. Para aplicá-las, `migrate.sh` exige confirmação explícita, grava um backup custom format fora do repositório, valida o arquivo e depois chama Flyway:

```bash
export DEV_BACKUP_DIR=/caminho/privado/fora/do/repositorio
bash scripts/dev/migrate.sh --confirm-dev
```

`backup.sh` requer `pg_dump` e `pg_restore`; `health.sh` e `start.sh` requerem `psql`. Os comandos verificam host Supabase autorizado, porta 5432, banco e `sslmode=verify-full`. Os arquivos de backup contêm dados do DEV e não devem ser versionados nem compartilhados sem autorização.

O seed QA é uma ação separada e opt-in; não apaga nem redefine dados existentes:

```bash
bash scripts/dev/seed.sh --confirm-dev-qa
```

## Playwright

Configure `PLAYWRIGHT_DEV_ADMIN_USER/PASSWORD` e `PLAYWRIGHT_DEV_STRIPE_QA_COMPANY_ID` para a empresa QA reservada a faturamento, além de `PLAYWRIGHT_DEV_BACKOFFICE_USER/PASSWORD/TOTP_SECRET` com um administrador já provisionado. O smoke do Backoffice calcula TOTP localmente a partir do segredo e valida login, dashboard, sessão e auditoria na API real. A suíte consulta `/v1/account` na Stripe e cria/recupera uma sessão de Checkout Sandbox na empresa QA, sem concluir pagamento; isso não valida o webhook nem liquidação de cobrança. Execute:

```bash
bash scripts/dev/test.sh --list
bash scripts/dev/test.sh
```

Playwright autentica pelos formulários reais de SaaS e Backoffice e guarda as sessões locais em `FrontEnd/playwright/.auth/`, ignorada pelo Git. `FrontEnd/playwright.backoffice.config.ts` contém somente testes de componentes com API simulada; execute-os separadamente com `cd Backoffice && npm run test:e2e:ui:mocks`. Eles não contam como evidência DEV. Não injete token e não use empresas de desenvolvimento geral nos testes de escrita.

Para executar somente o smoke real do Backoffice, sem a suíte SaaS:

```bash
bash scripts/dev/test.sh --backoffice-only
```

## Windows

`dev.ps1` encaminha ações para WSL2. Instale a toolchain e mantenha `.env.dev` na distribuição Linux; execute no diretório do repositório dentro do WSL para preservar as permissões de segredos e o controle de processos. Exemplos no PowerShell:

```powershell
scripts/dev/dev.ps1 setup
scripts/dev/dev.ps1 test-backend
scripts/dev/dev.ps1 start
scripts/dev/dev.ps1 migrate --confirm-dev
scripts/dev/dev.ps1 stop
```

Consulte [`docs/engineering/dev-environment.md`](../../docs/engineering/dev-environment.md) para o contrato de configuração, limites, migrations e estado do provisionamento.
