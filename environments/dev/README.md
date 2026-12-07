# DEV

DEV executa o backend, SaaS Angular, Landing Page, Portal do Cliente e Backoffice localmente. O banco é PostgreSQL Supabase via Session Pooler, porta 5432, banco `postgres`; o backend é o único componente que acessa PostgreSQL.

O arquivo local `environments/dev/.env` foi consolidado com as credenciais locais já existentes e o alvo Supabase informado. A URL canônica inclui `/postgres` e `sslmode=verify-full`, exigido pelo guard do backend. A senha permanece fora dos arquivos versionados.

O host/porta responderam à tentativa JDBC, mas o cliente não validou a cadeia do certificado com o bundle público instalado. Portanto, a autenticação, o schema e o histórico Flyway ainda não foram confirmados. Nenhuma migration ou escrita foi executada. Depois de configurar a CA oficial, rode `scripts/environments/check-database.ps1` ou `scripts/environments/validate-environment.ps1 -Environment dev`.

O DEV exige SSL `verify-full`, que valida criptografia e identidade do servidor. A CA pública padrão da estação não reconheceu a cadeia apresentada pelo endpoint; configure `SUPABASE_DB_CA_FILE` apontando para o certificado CA oficial fornecido pelo projeto Supabase. Arquivos `.crt` e `.pem` são ignorados pelo Git. Não use `sslmode=require` nem confie no certificado recebido sem validar sua origem.

O legado `SMTP_*` aponta para um servidor remoto e não foi copiado para o envio ativo DEV. O profile usa SMTP local (`localhost:1025`) para não enviar e-mails reais. O Stripe DEV permanece em modo de teste. Playwright usa credenciais QA locais, sem executar suíte até o backend e o banco estarem acessíveis.

## Comandos

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/environments/check-database.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/environments/start-dev.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/environments/stop-dev.ps1
```

```bash
bash scripts/dev/health.sh
bash scripts/dev/start.sh
bash scripts/dev/stop.sh
```

Migrations exigem ação explícita, backup verificado e conferência do destino: `bash scripts/dev/migrate.sh --confirm-dev`. Não rode até confirmar a identidade e o estado do banco DEV.
