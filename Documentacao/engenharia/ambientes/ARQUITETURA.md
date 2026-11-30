# Arquitetura e separação

O produto mantém quatro frontends (Angular SaaS e três aplicações Next.js) consumindo uma API Spring Boot e um PostgreSQL por ambiente. DEV usa o PostgreSQL local existente. HML e PRD exigem bancos e credenciais exclusivos. Os três frontends Next foram alinhados às portas locais 3000/3001/3002.

`dev`, `hml` e `prod` são perfis Spring mutuamente exclusivos. `prod` é o perfil da operação PRD. O guard de inicialização exige correspondência entre perfil, identificador do ambiente, nome e hostname PostgreSQL e modo Stripe. CORS é configurado por ambiente.

Fiscal permanece módulo no monólito modular. Migrations Flyway continuam em uma sequência única `backend/src/main/resources/db/migration`; não foram reescritas.

Não foi criada infraestrutura HML. URLs HML/PRD descritas neste diretório são configurações propostas. Não houve mudança DNS, publicação ou deploy.
