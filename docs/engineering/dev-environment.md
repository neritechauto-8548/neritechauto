# Ambiente DEV

## Arquitetura e profiles

O SaaS usa Angular/PrimeNG; Landing Page, Portal do Cliente e Backoffice usam React; o backend é Spring Boot/Java; o banco é PostgreSQL; Flyway gerencia migrations; Hibernate valida o schema; JasperReports gera relatórios e Playwright cobre fluxos integrados. Há somente três profiles operacionais: `dev`, `hml` e `prd`. `test` é interno e isolado.

O computador do desenvolvedor e o Codex Cloud usam `APP_ENV=dev` e `SPRING_PROFILES_ACTIVE=dev`, com destinos de banco diferentes. O computador pode usar o Supabase DEV definido no `.env` local. O Codex Cloud usa PostgreSQL 16 executado pelo Docker dentro do próprio ambiente, em `127.0.0.1:5434/nerisys`. Não tente conectar ao Supabase pelo Codex Cloud. HML e PRD não fazem parte deste procedimento.

## Variáveis existentes

O backend DEV lê as variáveis existentes `DATABASE_URL_DEV`, `DATABASE_USERNAME_DEV`, `DATABASE_PASSWORD_DEV`, `DATABASE_ALLOWED_HOSTS_DEV` e `DB_NAME_DEV`, além de `APP_ENV` e `SPRING_PROFILES_ACTIVE`. No Cloud, os scripts aplicam ao processo os mesmos valores do banco genérico (`DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`) e do DEV; nenhum profile, alias de conexão ou implementação de datasource novo é criado. As demais variáveis de JWT, SMTP, Stripe, AES, HMAC, identidade, Backoffice e requisitos legais continuam sendo fornecidas pelo ambiente seguro existente.

O `.env.example` descreve as variáveis em português e serve como base local; nunca copie o `.env` preenchido para o Git. Cloud ignora um `.env` eventualmente presente e usa as variáveis injetadas. Stripe deve permanecer em modo de teste. Fluxos de inicialização e smoke não enviam e-mail, não emitem documentos fiscais nem realizam pagamentos.

## Setup e execução no Cloud

```bash
bash scripts/dev/setup.sh
bash scripts/dev/start.sh --codex-cloud --saas-only
bash scripts/dev/health.sh --codex-cloud --saas-only
```

O setup prepara Java 21, Maven, Node.js 22, Yarn, Chromium e dependências pelos lockfiles, e compila as quatro aplicações sem conexão ao banco. A inicialização Cloud valida ou reutiliza o container PostgreSQL fixado por digest, com dados em `.dev/postgres-data`, senha aleatória em arquivo privado e publicação apenas em loopback. Verifica porta, disponibilidade, autenticação, database, schema, encoding e `SELECT 1`. Não apaga nem reinicializa um volume existente.

Depois do PostgreSQL, o startup faz backup fora do repositório, aplica migrations pendentes por Flyway, inicia backend e seed idempotente de duas empresas fictícias. Cada empresa recebe usuário administrador, grupo com permissões do catálogo, funcionário, cargo, assinatura trial e configuração inicial pelos serviços/domínio existentes. As credenciais QA privadas ficam em `.dev/qa-credentials`. Por fim, inicia o Angular e valida os health checks. Nenhuma chamada ao Supabase é feita.

`--saas-only` valida apenas backend e Angular; indisponibilidade da Landing Page, Portal do Cliente ou Backoffice não impede a homologação SaaS. O comando local sem `--codex-cloud` continua usando o `.env` e seu banco Supabase, sem inicializar PostgreSQL local:

```bash
bash scripts/dev/start.sh
bash scripts/dev/health.sh
bash scripts/dev/stop.sh
```

`stop.sh` encerra processos de aplicação controlados pelos scripts, mantendo o container e seus dados. Em uma máquina Cloud nova, `.dev/` pode começar vazia: Docker recria o banco, Flyway constrói o schema e o seed recria as contas QA.

## Migrations e backup

Hibernate usa `ddl-auto=validate`. Flyway é a única ferramenta que cria/altera o schema. No startup Cloud, migrations pendentes são aplicadas após um backup validado; para execução manual:

```bash
bash scripts/dev/migrate.sh --confirm-dev --codex-cloud
```

O backup custom format fica por padrão em `/tmp/neritech-dev-backups`, fora do repositório. O script rejeita tabelas sem histórico Flyway. Não usar `clean`, baseline automático, `repair`, reset, `DROP` ou `TRUNCATE`. No computador, migrations continuam explícitas e o destino é o DEV do `.env`:

```bash
export DEV_BACKUP_DIR=/caminho/privado/fora/do/repositorio
bash scripts/dev/migrate.sh --confirm-dev
```

## Testes integrados

Os testes backend existentes usam PostgreSQL real efêmero do Testcontainers sob o profile interno `test` e não leem `.env` nem acessam DEV:

```bash
bash scripts/dev/test-backend.sh
```

Playwright deve usar Chromium headless, login pelo formulário real do SaaS, JWT real e persistência PostgreSQL. As specs integradas não devem substituir auth/persistência por mocks. Screenshots, traces, sessões e relatórios ficam em diretórios ignorados pelo Git; não versionar sessões ou dados sensíveis. Para gravar dados, usar somente as empresas QA dedicadas. A interface mockada do Backoffice serve apenas para testes isolados de componentes.

Não executar integrações externas sem necessidade. As credenciais Stripe são de teste; o seed e os testes de cliente não chamam Stripe nem enviam e-mails. Testes de webhook ou checkout devem ser escolhidos explicitamente quando o fluxo exigir comunicação real com o serviço de teste.

## Segurança e operação

`EnvironmentConfigurationGuard` valida profile, `APP_ENV`, destino permitido, segredos e Stripe de teste antes da conexão. No Cloud, o datasource e o Flyway precisam apontar exatamente ao PostgreSQL local configurado. No computador, o datasource Supabase exige Session Pooler, banco correto, host permitido e TLS `verify-full`.

Os três frontends não acessam o banco diretamente. Não usar credenciais Supabase no Cloud, não conectar a HML/PRD, não criar profiles adicionais, não desativar autenticação ou validações, e não expor segredos em logs, relatórios ou commits. Não declare migração, login, persistência, PDF Jasper ou Playwright aprovado sem executar e registrar a evidência correspondente.
