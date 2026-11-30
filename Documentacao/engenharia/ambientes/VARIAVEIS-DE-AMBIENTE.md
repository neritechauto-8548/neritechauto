# Variáveis de ambiente

Use sufixos consistentes `_DEV`, `_HML`, `_PROD` no backend. Exemplos sanitizados: `backend/.env.dev.example`, `.env.hml.example`, `.env.prod.example`; cada frontend possui `.env.hml.example` e `.env.prod.example`. Local `.env` é ignorado. Não copie secrets entre ambientes.

Não usar segredos em `NEXT_PUBLIC_*` nem bundles Angular. URLs públicas podem ser públicas; tokens, JWT, Stripe secret/webhook, SMTP, chaves de identidade e MFA são apenas server-side. Chaves fiscais e de object storage ainda precisam ser integradas ao secret store específico de cada ambiente antes do deploy.

Variáveis ausentes obrigatórias nos perfis HML/PRD devem impedir inicialização. CORS, URL do Backoffice, cookies e conexão DB são específicos por perfil.
