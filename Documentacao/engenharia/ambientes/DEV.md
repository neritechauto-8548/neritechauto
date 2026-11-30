# DEV

Perfil Spring `dev`, também perfil padrão. O banco DEV é o PostgreSQL local anteriormente apontado pela configuração local: `localhost:5434/nerisys`, schema `public`. A conexão está restrita pelo guard aos hosts de loopback e database `nerisys`.

Antes das alterações foi criado backup custom-format fora do Git e validada restauração em banco descartável. As 12 migrations pendentes passaram primeiro em clone e depois foram aplicadas pelo Flyway ao DEV original, preservando os dados: 310 tabelas públicas, 29 migrations aplicadas, versão atual `v384`. O serviço iniciou e readiness respondeu HTTP 200/UP.

Arquivo local `backend/.env` passou a declarar perfil DEV e variáveis `_DEV`; não deve ser commitado. Valores foram mantidos em arquivo ignorado. Use `.env.dev.example` como referência para outras máquinas. O guard valida perfil, host/database permitidos e formato/ambiente das chaves antes de inicializar datasource/Flyway; Stripe DEV exige `sk_test_`; SMTP usa Mailpit local por padrão.

Inicialização: `scripts/dev/verificar.ps1`, seguido de `scripts/dev/iniciar.ps1`. O iniciador salva PIDs dos listeners e logs em `%TEMP%`; encerre com `scripts/dev/parar.ps1`. A API foi iniciada com perfil DEV na porta 18080, readiness respondeu HTTP 200/UP e o processo de validação foi encerrado. O backend também validou em banco vazio descartável. Builds das quatro aplicações passaram; testes automatizados do Playwright e UI Mode não foram executados.
