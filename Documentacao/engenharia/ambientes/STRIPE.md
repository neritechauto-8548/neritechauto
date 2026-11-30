# Stripe

O guard da aplicação exige `sk_test_` em DEV/HML e `sk_live_` em PRD. `application-dev.yml`, `application-hml.yml` e `application-prod.yml` usam variáveis segregadas e IDs específicos. `docker-compose.yml` mapeia credenciais de produção para nomes `_PROD`; o Compose não foi iniciado.

DEV local foi classificado como chave de teste e diferente da variável de produção presente na configuração local; valores não foram exibidos. HML precisa de sandbox, produtos, preços e webhook exclusivos. Validar assinatura/idempotência de webhook com ambientes controlados antes de liberar cobrança. Não houve evento ou cobrança nesta execução.
