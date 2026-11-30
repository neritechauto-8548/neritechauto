# Variáveis de ambiente

DEV local e DEV Cloud usam o mesmo contrato funcional. A referência sem segredos está em [`.env.example`](../../../.env.example); copie para `.env.dev` local e configure as mesmas variáveis no cofre do runtime Cloud.

As variáveis principais de DEV são `SPRING_PROFILES_ACTIVE=dev`, `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`, `SUPABASE_DB_HOST`, `SUPABASE_DB_NAME`, `JWT_SECRET`, `STRIPE_SECRET_KEY` e os segredos de Backoffice/identidade. Os fluxos Playwright reais também exigem `PLAYWRIGHT_DEV_ADMIN_USER/PASSWORD` da empresa QA e `PLAYWRIGHT_DEV_BACKOFFICE_USER/PASSWORD/TOTP_SECRET` de administrador já provisionado. Use apenas o projeto Supabase autorizado e a workspace Stripe de teste. A URL JDBC deve usar `sslmode=verify-full`, sem usuário/senha embutidos.

Uma role separada para Flyway é opcional e só pode ser configurada quando provisionada no Supabase. `SPRING_FLYWAY_URL`, `SPRING_FLYWAY_USER` e `SPRING_FLYWAY_PASSWORD` devem apontar ao mesmo host, porta e banco do datasource. As migrations não rodam no startup regular: use o script documentado em [`DEV.md`](./DEV.md), que exige backup.

HML e PRD permanecem independentes. Suas credenciais não devem ser colocadas no runtime de desenvolvimento nem reaproveitadas em `.env.dev`. Não copie secrets entre ambientes.

Não coloque segredos em `NEXT_PUBLIC_*` ou nos bundles Angular. URLs públicas podem ser públicas; Stripe secret/webhook, SMTP, JWT, identidade, MFA, dados fiscais e tokens de APIs devem permanecer server-side, em `.env.dev` local não versionado ou no secret store do ambiente correspondente.
