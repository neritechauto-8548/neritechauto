# Ambiente DEV e invariantes técnicos

Repositório e branch padrão neritech/master. Confirme checkout, alterações, scripts e versões. SaaS FrontEnd Angular/PrimeNG; PortalCliente, landpage e Backoffice React/Next conforme manifests; backend Java/Spring Boot, Maven, PostgreSQL, Flyway. Preserve serviços e configuração existentes; não reinstale/reinicie sem necessidade.

## Ambientes e dados
- Profiles operacionais dev, hml, prd; test interno isolado. DEV local pode usar Supabase configurado pelo .env; Cloud usa PostgreSQL 16 local 127.0.0.1:5434/nerisys, sem acesso Supabase. APP_ENV=dev e SPRING_PROFILES_ACTIVE=dev. Não crie profiles alternativos ou misture credenciais/destinos.
- Preserve DATABASE_URL, DATABASE_USERNAME, DATABASE_PASSWORD, equivalentes _DEV, DATABASE_ALLOWED_HOSTS_DEV, DB_NAME_DEV e demais variáveis JWT/SMTP/Stripe/AES/HMAC/identidade/auditoria. Nunca exponha valores.
- Confira docs/engineering/dev-environment.md e scripts/dev/. Cloud: start.sh --codex-cloud --saas-only e health.sh --codex-cloud --saas-only são referências para SaaS; escolha opções reais do alvo. Local preserve configuração existente. Para migrations Cloud, confira migrate.sh --confirm-dev --codex-cloud; backup verificado, Flyway, Hibernate ddl-auto=validate. Sem DROP/TRUNCATE, flyway clean/baseline/repair para ocultar divergências, remoção de volumes ou acesso PRD.
- QA: empresas fictícias, login pelo formulário, credenciais privadas .dev/qa-credentials quando existentes; nunca injete token como evidência de login real. Dados de teste identificados, limpeza seletiva, sem truncar banco compartilhado; evidências sanitizadas. Não enviar e-mails reais, cobrar Stripe live ou emitir documentos fiscais.
- Banco: nomenclatura de domínio em português, tabelas normalizadas por domínio com tipos/FKs/índices, sem configurações genéricas arbitrárias em JSON; segredos protegidos. Migrations aditivas, não editar aplicadas; ações destrutivas exigem análise, backup e autorização. Verifique transações, isolamento empresa_id e autorização por recurso no backend.

## Padrões específicos do SaaS
- Reuse overlay Angular CDK global para drawers que cobrem shell; mantenha foco e scroll.
- Exclusão/desativação/remoção persistente: ConfirmationService global, confirmação explícita, cancelamento e impacto; nunca window.confirm. Remover vínculo/registro conforme regra, não substituir silenciosamente por inativação.
- Feedback de ações: MessageService e p-toast raiz nt-toast-config; não criar toast local ou faixa substituta. Erros de campo e mensagens contextuais de importação podem permanecer próximos ao controle.
- Preserve login, sessão, menu, permissões, contratos e dados; corrija somente dependências necessárias. Para layout, consulte decisões atuais e evidência visual aprovada, não código antigo como norma.
