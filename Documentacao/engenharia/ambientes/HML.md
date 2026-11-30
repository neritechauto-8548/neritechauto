# HML

**Estado: configurado no código, infraestrutura pendente.** Perfil `hml` exige variáveis `_HML` explícitas, Stripe de teste, DB name e hosts permitidos. Cookies seguros e CORS apontam apenas aos domínios HML propostos.

Banco sugerido: `neritechauto_hml`, exclusivo e com usuário próprio. Provisione PostgreSQL, usuário, backup/restore, secrets, SMTP, Stripe sandbox, storage e observabilidade antes de operar. Não use cópia de dados pessoais de PRD sem anonimização/autorização.

Domínios propostos: `app-hml`, `hml`, `portal-hml`, `backoffice-hml` e `api-hml`. Nenhum DNS ou HTTPS foi alterado. Use `backend/.env.hml.example` somente como modelo; não há secrets reais provisionados.
