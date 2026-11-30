# Segurança de ambientes

Perfil explícito não basta: startup guard combina perfil, ambiente, host/database e modo Stripe. Cada perfil define CORS independente. Tokens de identidade e credenciais do Backoffice usam variáveis próprias. Arquivos `.env` com segredo são ignorados; templates usam placeholders.

Ainda requer integração/validação específica para segredos fiscais, object storage, cookies de todas as aplicações, analytics, seeds e rotação de credenciais. Não publique endpoints Actuator detalhados. Não imprimir segredo ou URL JDBC completa em logs/relatórios.
