# Chave de proteção das credenciais

As configurações SMTP e os arquivos/senhas de certificado A1 são cifrados com AES-256-GCM antes de serem gravados no PostgreSQL.

Configure uma chave `NERITECH_CHAVE_CRIPTOGRAFIA` Base64 de 32 bytes separada por ambiente. Gere-a com `openssl rand -base64 32` e mantenha-a em cofre de segredos. Todas as instâncias do mesmo ambiente precisam compartilhar a chave; preserve-a em backups protegidos, pois sem ela os segredos já armazenados não poderão ser lidos. Não reutilize a chave entre DEV, HML e PRD e não grave a chave no repositório nem em logs.

O Docker Compose exige essa variável. Na execução local de DEV, copie `.env.example` para `.env` na raiz do repositório; no Codex Cloud use a variável de runtime já cadastrada. Esse arquivo é ignorado pelo Git. HML e PRD usam variáveis próprias do deployment:

```powershell
$env:NERITECH_CHAVE_CRIPTOGRAFIA = '<chave-base64-estável-de-32-bytes>'
mvn spring-boot:run "-Dspring-boot.run.profiles=dev"
```

Gere a chave uma única vez com `openssl rand -base64 32`, mantenha o mesmo valor em todas as reinicializações e instâncias e guarde-o em um cofre de segredos. Não gere uma chave diferente a cada execução.

Sem uma chave válida, a aplicação inicia normalmente, mas rejeita gravações de configurações que contenham segredos com erro controlado `503`.

## Chave temporária de desenvolvimento

A chave temporária fica somente no arquivo `backend/.env` local (ignorado pelo Git) e no ambiente do usuário Windows desta estação. Preserve exatamente o mesmo valor enquanto houver dados cifrados com ela. Não copie a chave para este documento nem para arquivos versionados.

## DEV local e Codex Cloud

O computador local e o Codex Cloud usam o mesmo profile Spring `dev`, mas cada ambiente tem seu destino PostgreSQL. Localmente, configure `DATABASE_URL_DEV`, `DATABASE_USERNAME_DEV` no formato `ROLE.PROJECT_REF`, `DATABASE_PASSWORD_DEV`, `DATABASE_ALLOWED_HOSTS_DEV` e `DB_NAME_DEV=postgres` para o Supabase DEV com `sslmode=verify-full`. No Codex Cloud, `scripts/dev/start.sh --codex-cloud` inicializa PostgreSQL 16 em `127.0.0.1:5434/nerisys`, gera uma senha privada exclusiva para o ambiente e alinha os valores genéricos e DEV somente no processo. Não tente conectar ao Supabase pelo Codex Cloud nem altere o `.env` local.

Nos dois ambientes, mantenha `APP_ENV=dev`, `SPRING_PROFILES_ACTIVE=dev`, `JWT_SECRET_DEV`, as chaves do Backoffice e de identidade, `NERITECH_CHAVE_CRIPTOGRAFIA` e uma `STRIPE_SECRET_KEY_DEV` de teste. Nunca use `JWT_SECRET` ou `STRIPE_SECRET_KEY` como fallback do profile DEV.

O usuário PostgreSQL precisa ter os privilégios autorizados no schema `public`. O backend valida o histórico Flyway no startup e falha se houver migration pendente. No Cloud, o startup cria backup validado e aplica migrations pendentes somente ao PostgreSQL local; localmente, migrations continuam explícitas com backup por `scripts/dev/migrate.sh --confirm-dev`. Não baselineie ou repare um histórico desconhecido.

Para provisionar a primeira conta, injete pelo cofre de segredos
`NERITECH_BOOTSTRAP_EMAIL` e `NERITECH_BOOTSTRAP_PASSWORD`. Use uma senha aleatória
com pelo menos 16 caracteres e até 72 bytes em UTF-8. Defina
`NERITECH_BOOTSTRAP_ENABLED=true` na primeira inicialização, faça login e retire as
três variáveis das próximas execuções. O provisionamento cria a empresa, a conta e
o grupo administrativo no mesmo commit e registra a conclusão no banco.

O cadastro inicial usa `00000000000000` como identificador fiscal provisório.
Preencha e valide os dados fiscais da empresa antes de emitir documentos.

## Stripe Billing e teste grátis

No DEV, configure `STRIPE_SECRET_KEY_DEV` com uma chave `sk_test_` já autorizada
e use `STRIPE_WEBHOOK_SECRET` para o endpoint de teste. HML/PRD usam suas chaves
separadas. A chave test é exigida no profile `dev`; `STRIPE_PUBLIC_KEY` identifica
a chave publicável já usada pelo frontend.

Configure `STRIPE_PRICE_PLUS_ID` com o preço mensal do plano de nível 2
(NeriTech Ultra no catálogo atual), `STRIPE_PRICE_SEGUNDO_PLANO_ID` com o preço
mensal do nível 1 (NeriTech Pro) e `STRIPE_PRODUCT_PLUS_ID` e
`STRIPE_PRODUCT_SEGUNDO_PLANO_ID` com os produtos correspondentes. O Checkout
valida produto, valor, moeda e recorrência antes de abrir a sessão. O período
comercial existente é de 14 dias e pode ser configurado por `STRIPE_TRIAL_DAYS`.

Defina `STRIPE_SUCCESS_URL`, `STRIPE_CANCEL_URL`, `STRIPE_PORTAL_RETURN_URL`
e `STRIPE_PORTAL_CONFIGURATION_ID` para o ambiente. A configuração do Portal
deve permitir troca entre os dois preços mensais, atualização de pagamento,
consulta de faturas e cancelamento ao fim do período. Cadastre o endpoint
`/api/v1/assinatura/webhook` com os eventos usados pelo backend e guarde o segredo
de assinatura desse endpoint no mesmo ambiente.
