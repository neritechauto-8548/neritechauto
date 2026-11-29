# Chave de proteção das credenciais

As configurações SMTP e os arquivos/senhas de certificado A1 são cifrados com AES-256-GCM antes de serem gravados no PostgreSQL.

Configure `NERITECH_CHAVE_CRIPTOGRAFIA` no ambiente do backend como uma chave Base64 de 32 bytes. Gere uma chave nova com `openssl rand -base64 32` e mantenha-a em um cofre de segredos. Use a mesma chave em todas as instâncias e preserve-a em backups protegidos: sem ela, os segredos já armazenados não poderão ser lidos. Não grave a chave no repositório nem em logs.

O Docker Compose exige essa variável. Na execução local por Maven, o Spring carrega `backend/.env`; mantenha a chave nesse arquivo local, ignorado pelo Git, ou defina-a antes de iniciar a aplicação:

```powershell
$env:NERITECH_CHAVE_CRIPTOGRAFIA = '<chave-base64-estável-de-32-bytes>'
mvn spring-boot:run "-Dspring-boot.run.profiles=prod"
```

Gere a chave uma única vez com `openssl rand -base64 32`, mantenha o mesmo valor em todas as reinicializações e instâncias e guarde-o em um cofre de segredos. Não gere uma chave diferente a cada execução.

Sem uma chave válida, a aplicação inicia normalmente, mas rejeita gravações de configurações que contenham segredos com erro controlado `503`.

## Chave temporária de desenvolvimento

A chave temporária fica somente no arquivo `backend/.env` local (ignorado pelo Git) e no ambiente do usuário Windows desta estação. Preserve exatamente o mesmo valor enquanto houver dados cifrados com ela. Não copie a chave para este documento nem para arquivos versionados.

## Primeira instalação

Provisione um banco PostgreSQL 15 ou superior vazio, com encoding UTF-8. O usuário de
`DATABASE_USERNAME` precisa de acesso ao banco e permissão de criação no schema
`public`. Configure `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`,
`JWT_SECRET` e a chave de criptografia no ambiente do backend. O Flyway aplica
as migrations a partir de `V1__estrutura_inicial.sql` e o Hibernate valida o
esquema. Bancos com o histórico Flyway anterior exigem um
procedimento de migração específico.

Para provisionar a primeira conta, injete pelo cofre de segredos
`NERITECH_BOOTSTRAP_EMAIL` e `NERITECH_BOOTSTRAP_PASSWORD`. Use uma senha aleatória
com pelo menos 16 caracteres e até 72 bytes em UTF-8. Defina
`NERITECH_BOOTSTRAP_ENABLED=true` na primeira inicialização, faça login e retire as
três variáveis das próximas execuções. O provisionamento cria a empresa, a conta e
o grupo administrativo no mesmo commit e registra a conclusão no banco.

O cadastro inicial usa `00000000000000` como identificador fiscal provisório.
Preencha e valide os dados fiscais da empresa antes de emitir documentos.

## Stripe Billing e teste grátis

Configure `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET` no cofre do backend.
Use uma chave de sandbox em desenvolvimento e homologação. `STRIPE_REQUIRE_TEST_KEY`
é habilitada por padrão. Se necessário, `STRIPE_PUBLISHABLE_KEY` identifica a chave
publicável do ambiente.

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
