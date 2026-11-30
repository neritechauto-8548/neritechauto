# Ambiente DEV compartilhado

## Arquitetura

Há três ambientes de produto: DEV, HML e PRD. O computador local e o Codex Cloud executam o mesmo profile Spring `dev` e apontam para o mesmo PostgreSQL Supabase DEV. HML e PRD continuam isolados, com segredos e bancos próprios. O backend Spring Boot é a única API com acesso ao PostgreSQL; Angular, Landing Page, Portal do Cliente e Backoffice chamam essa API.

O profile `codex` foi removido. O DEV aceita somente host Supabase Direct Connection (`db.<ref>.supabase.co`) ou Supavisor Session Pooler (`*.pooler.supabase.com`), porta 5432, nome de banco informado e `sslmode=verify-full`. `EnvironmentConfigurationGuard` compara profile, host e banco antes da inicialização de Flyway/Hibernate e exige uma chave Stripe `sk_test_`.

## Estado do provisionamento

As capturas fornecidas mostram o Supavisor Session Pooler `aws-1-us-east-2.pooler.supabase.com:5432`, database `postgres` e role `postgres.qgmuonufqtmfpdrounai`. A senha está mascarada; a senha de DEV não está disponível como variável segura neste runtime. O projeto também corresponde ao ref `qgmuonufqtmfpdrounai`, mas plano, versão PostgreSQL, grants e políticas da Data API ainda não foram verificados no painel. A resolução DNS do host pooler falhou nesta execução. Nenhuma conexão autenticada, backup, migration, seed, alteração de grants ou teste Stripe foi concluído. O PostgreSQL local legado não é uma origem aprovada para migração nem fallback do Codex.

Quando houver acesso à conta, conferir primeiro se já existe um projeto DEV adequado. Usar plano gratuito e região São Paulo caso estejam disponíveis. Não criar outro projeto enquanto a existência do projeto anterior não estiver esclarecida. Não transferir dados sem identificar a origem e produzir um backup validado.

## Configuração local e Cloud

Copie `.env.example` para `.env.dev`, preencha somente com valores DEV e configure os mesmos valores no gerenciador seguro do Codex Cloud. Não envie senhas, JWTs, chaves Stripe ou dumps pelo Git/chat. O contrato usa `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`, `SUPABASE_DB_HOST` e `SUPABASE_DB_NAME`. A URL precisa usar TLS com verificação completa; senha não deve ser embutida nela.

Gere valores aleatórios para os segredos de aplicação, por exemplo com `openssl rand -base64 32`. Configure Stripe em modo de teste, com os mesmos produtos e Prices já existentes no workspace compartilhado. Uma chave `sk_live_` faz o backend recusar a configuração DEV. IDs de Price, assinatura de webhook e chaves não são inventados pelo projeto.

As origens locais dos quatro frontends podem variar por runtime. No Codex Cloud, acrescente somente as origens oficiais de preview a `NERITECH_DEV_CORS_ALLOWED_ORIGINS`; não use curingas. Ajuste URLs de retorno do Checkout/Portal para o frontend daquele runtime. Essas variações são operacionais e não mudam regras de negócio.

O acesso do browser ao PostgreSQL é proibido. Depois de provisionar, revisar as roles `anon` e `authenticated`, grants e políticas da Data API no painel Supabase. Esse ajuste não foi executado sem acesso ao projeto. A aplicação deve usar uma role de aplicação com privilégios mínimos, e a role migrator deve ser separada quando o projeto e as permissões existentes permitirem.

## Instalação e execução

Use JDK 21, Maven 3.9+, Node.js 22, Yarn 1.22 e os PostgreSQL client tools (`psql`, `pg_dump`, `pg_restore`). O setup compila sem se conectar ao banco:

```bash
bash scripts/dev/setup.sh
```

Os testes backend executam com profile `test` e PostgreSQL efêmero Testcontainers, sem ler `.env.dev` e sem usar o Supabase compartilhado:

```bash
bash scripts/dev/test-backend.sh
```

Essa suíte verifica a aplicação e o isolamento em banco temporário. A validação funcional de DEV exige conexão separada ao PostgreSQL Supabase compartilhado, além de Stripe Sandbox e usuários QA configurados.

Em Windows, `scripts/dev/dev.ps1` encaminha ações para WSL2. Mantenha o checkout, toolchain e `.env.dev` na distribuição Linux para preservar o comportamento de processos e permissões.

Após preencher `.env.dev` e confirmar que o profile aponta ao Supabase DEV:

```bash
bash scripts/dev/start.sh
bash scripts/dev/health.sh
bash scripts/dev/stop.sh
```

O start gerencia somente backend, Angular, Landing Page, Portal do Cliente e Backoffice locais. Ele não inicia PostgreSQL local e recusa ocupar portas que pertençam a outro processo. O stop encerra apenas processos registrados pelos próprios scripts.

O Portal do Cliente compila e abre em HTTP, mas o backend desta branch ainda não implementa login/histórico do proprietário. As rotas BFF deixam os endpoints de integração vazios e respondem 503; a disponibilidade da porta 3001 não é evidência de login funcional.

## Migrations e backup

Flyway continua habilitado, com validação, `clean-disabled`, sem baseline automático, repair ou migrations fora de ordem. Inicializações do backend validam o histórico e param se houver migration pendente. Aplicar migration é explícito e cria um backup custom format fora do repositório:

```bash
export DEV_BACKUP_DIR=/caminho/privado/fora/do/repositorio
bash scripts/dev/migrate.sh --confirm-dev
```

O script confirma profile, host Supabase, porta, banco e TLS; cria dump com `pg_dump`; verifica a listagem com `pg_restore --list`; e então valida/aplica Flyway. Nunca usar `flyway clean`, `baseline` ou `repair` para ocultar divergências. Scripts de migração não executam seed, Bootstrap, scheduler ou carga de catálogo. Migrations devem ser aditivas e retrocompatíveis.

`scripts/dev/backup.sh` cria um novo dump privado e não substitui backups anteriores. O arquivo precisa ser armazenado e retido fora do Git. Nenhum backup é feito automaticamente durante a inicialização normal.

## Seed e usuários QA

O seed não roda no startup. Após confirmar no projeto compartilhado que a empresa e o e-mail reservados ainda não existem, configurar `NERITECH_QA_ADMIN_EMAIL` com domínio fictício `@neritech.test` e `NERITECH_QA_ADMIN_PASSWORD` como secrets. Então executar:

```bash
bash scripts/dev/seed.sh --confirm-dev-qa
```

O seed cria a empresa fictícia `NERITECH QA 01`, cargo, grupo e usuário administrador por meio das regras/services existentes. Ele é transacional e idempotente. Se encontrar o documento reservado associado a outra empresa, e-mail fora do tenant, senha divergente ou permissões divergentes, interrompe sem reescrever a conta existente. O mesmo login deve ser configurado para `PLAYWRIGHT_DEV_ADMIN_USER/PASSWORD`.

Outras empresas QA, usuários de permissões parciais/leitura e a conta global do Backoffice precisam ser cadastrados pelos fluxos administrativos oficiais e revisados antes da automação. O seed não cria acesso global nem usuários em HML/PRD.

## Playwright e autenticação

O `FrontEnd/playwright.config.ts` seleciona um único ambiente explícito por execução (`E2E_ENVIRONMENT`, padrão `dev`) e usa Chromium, uma worker, trace, screenshot e vídeo em falha. `scripts/dev/test.sh` autentica o SaaS com a conta da empresa QA e o Backoffice com um administrador de plataforma já provisionado, senha e segredo TOTP. O smoke real consulta dashboard, sessão e auditoria pelo backend conectado ao DEV. A suíte valida a chave Stripe Sandbox com uma consulta autenticada e cria/recupera uma sessão de Checkout na empresa QA de faturamento, confirmando URL de teste e recuperação do mesmo checkout persistido. Não conclui pagamento nem valida webhook ou liquidação. Sessões ficam em `FrontEnd/playwright/.auth/`, ignorado pelo Git. A configuração `playwright.backoffice.config.ts` é apenas UI mockada, separada e não conta como validação DEV.

Para listar a seleção padrão sem acessar o banco:

```bash
bash scripts/dev/test.sh --list
```

Para executar as suítes funcionais SaaS e Backoffice no DEV:

```bash
bash scripts/dev/test.sh
```

Para executar somente os fluxos reais do Backoffice, use `bash scripts/dev/test.sh --backoffice-only`. Os testes de escrita do SaaS devem usar apenas a conta e a empresa QA autorizadas. A configuração mockada de interface fica separada em `cd Backoffice && npm run test:e2e:ui:mocks`.

HML requer `PLAYWRIGHT_HML_CONFIRMED=1`; PRD requer confirmação explícita, perfil `readonly` e segue sem testes de escrita. Os quatro frontends são compilados em `setup.sh`; fluxos reais de Stripe e jornadas que alteram dados dependem de projeto, usuários, credenciais e endpoint/webhook de teste provisionados.

## Stripe, webhooks e tarefas agendadas

DEV exige chave Stripe de teste. Configure local e Cloud para o mesmo workspace de teste, reutilizando produtos, Prices, clientes e subscriptions já existentes. O endpoint DEV de webhook e o signing secret correspondente dependem de um endpoint acessível estável ou Stripe CLI autorizada; não foram provisionados neste checkout. O handler precisa receber a assinatura válida, persistir `stripe_event_id` e processar efeitos de forma idempotente antes de se considerar homologado.

Os jobs de catálogo usam reserva de linhas com `FOR UPDATE SKIP LOCKED`. Reconciliação Stripe, vencimento de trial e despacho de notificações usam advisory locks PostgreSQL compartilhados para evitar duas execuções simultâneas entre os backends. As notificações por e-mail continuam dependentes de um provedor de teste configurado; SMTP não oferece garantia de exatamente uma entrega em falha de processo após envio, portanto a integração precisa ser monitorada e validada com o provedor escolhido.

## Limitações e verificação

Sem variáveis seguras no runtime e acesso de rede publicado, permanecem bloqueados: inspeção de dados legados, dump e migração, validação JDBC/TLS real, grants/Data API, seed e usuários QA, início dos quatro serviços conectados, login, webhook e Stripe Sandbox. Não usar banco local do Codex como fallback. Não declarar conectividade, homologação integrada ou migração concluída sem evidência do projeto real.
