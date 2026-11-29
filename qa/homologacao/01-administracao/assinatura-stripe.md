# Teste grátis e assinatura Stripe

Execução de 25/11/2026 em PostgreSQL isolado e Stripe sandbox.

## Catálogo e configuração

| Nível | Nome no catálogo e no Stripe | Cobrança |
|---|---|---:|
| 1 | NeriTech Pro | R$ 79,90/mês |
| 2 (Plus) | NeriTech Ultra | R$ 230,00/mês |

Os dois produtos e preços mensais existentes foram confirmados pela API do Stripe. A orientação posterior limitou a oferta à cobrança mensal. Os dois preços anuais criados na primeira configuração foram arquivados no sandbox. A landing page e a tela Administração / Assinatura exibem a cobrança mensal, e a API recusa novos checkouts anuais.

O Portal de Cobrança do sandbox foi configurado com os dois preços mensais, troca de planos, histórico de faturas, atualização da forma de pagamento e cancelamento programado. O backend lê o identificador do Portal pelo ambiente.

## Cadastro e dependências

- A landing page pede nome da oficina, nome do responsável, e-mail, telefone com DDD e um CPF ou CNPJ, além do aceite legal. O e-mail é confirmado antes do provisionamento.
- A V12 permite registrar um documento por cadastro e mantém os registros legados. A empresa recebe o nome fantasia informado. O funcionário recebe o vínculo com o usuário administrador e o contato principal.
- A identidade é registrada com as proteções do serviço de elegibilidade. O cadastro confirmado usa chaves estáveis de idempotência para criar Customer e Subscription no Stripe. A assinatura do nível 2 começa em `trialing` e tem configuração de pausa ao terminar sem forma de pagamento.
- O acesso usa um link de uso único com validade de 48 horas. O banco guarda o hash do token, e a autenticação usa a senha definida pelo responsável.
- A V13 registra tentativas de envio das notificações comerciais. Os avisos de vencimento, encerramento, pagamento, troca, cancelamento e reativação usam a fila persistente e o endereço de um administrador ativo da oficina.

## Verificações

| Funcionalidade | Evidência | Status |
|---|---|---|
| Cadastro com CPF e CNPJ, nome fantasia, funcionário, usuário e duplicidade | `TrialSimplificadoIntegrationTest` com PostgreSQL e providers simulados | Aprovado no teste local |
| Ativação e reutilização do link | `TrialSimplificadoIntegrationTest` e `AuthControllerTest` | Aprovado no teste local |
| Controle de acesso e eventos | `AutorizacaoAssinaturaServiceTest`, `StripeWebhookControllerTest`, `StripeOperacaoIdempotenciaServiceTest` | Aprovado nos testes locais |
| Catálogo mensal e configuração do Portal | API real do Stripe sandbox | Aprovado |
| Cadastro, assinatura, login e abertura do Portal | `TrialStripeSandboxIntegrationTest` com CPF e CNPJ e SMTP simulado | Aprovado no sandbox |
| Webhook do sandbox | Seis eventos `customer.subscription.updated` processados no reteste. A Stripe CLI recebeu HTTP 200 para os eventos verificados | Aprovado no sandbox |
| Landing page | Dois cenários de `trial-landing.spec.ts` em Chromium com API simulada | Aprovado |
| Entrega do e-mail de ativação | `TrialActivationEmailTest` capturou a mensagem por SMTP local. O provedor SMTP aceitou o modelo de homologação e o responsável confirmou a chegada à caixa de entrada por captura de tela | Aprovado |
| Pausa após o teste | Término antecipado de assinatura sintética confirmou `paused` sem cartão | Aprovado no sandbox |
| Oferta mensal em Minha assinatura | Chromium autenticado verificou os dois preços e a indicação mensal para os cadastros com CPF e CNPJ | Aprovado no sandbox |
| Checkout mensal nos dois planos | Backend reutilizou sessões para a mesma solicitação. O Chromium abriu sessões do sandbox a partir da tela autenticada, com HTTP 200 no endpoint de Checkout nos dois cenários | Abertura aprovada. Pagamento pelo formulário do Stripe pendente |
| Faturas pagas em sandbox | Assinaturas sintéticas criadas pela API confirmaram faturas de R$ 79,90 e R$ 230,00. Os dois eventos assinados `invoice.paid` receberam HTTP 200 e os valores em BRL foram conciliados no banco isolado | Aprovado para as faturas pagas pela API |
| Troca de plano pelo Portal | A tela autenticada abriu o Portal, que confirmou a troca de NeriTech Pro para NeriTech Ultra. O plano de R$ 230,00 mensais apareceu como ativo em Minha assinatura e no PostgreSQL isolado | Aprovado no sandbox |
| Falha de pagamento | A API do sandbox recusou um pagamento sintético | Recusa aprovada pela API. Exibição no Checkout pendente |
| Cancelamento programado e reativação | O backend confirmou a alteração e a reversão no Stripe em ambos os cadastros | Aprovado no sandbox |
| Dependências e isolamento multiempresa | Onze testes direcionados de Empresa, permissões e Funcionários em PostgreSQL | Aprovado no recorte testado |

Foram aprovados **34 testes Java** no conjunto de assinatura, **11 testes direcionados** de dependências e **2 cenários Chromium** da landing page na primeira execução. O TypeScript da landing page e a compilação Angular também passaram. O Flyway aplicou V12 e V13 ao PostgreSQL isolado. Com o reteste de 26/11/2026, a matriz registra 11 de 17 cenários aprovados (65%) e 6 parciais. O percentual mede os cenários da matriz. A cobertura de linhas não foi medida.

O ambiente local exigiu o repositório de certificados do Windows para o SDK Java acessar o sandbox com TLS. O teste real usa o segredo temporário da Stripe CLI. A configuração de um endpoint permanente exige a URL de homologação e o segredo correspondente.

O e-mail externo utilizou um link de demonstração. A validade, o uso único e o login após ativação foram exercitados com os usuários do PostgreSQL isolado. O modelo final oferece alternativa em texto e inclui logotipo, datas da avaliação, botão de ativação e contato de suporte. O reteste com esse modelo passou em 12 casos Java, incluindo a entrega e a conferência do conteúdo em SMTP local.

Os serviços de backend e banco do Compose passaram na validação. A versão local do Compose rejeita a propriedade `configs.content` preexistente na configuração do Nginx.

## Reteste de 26/11/2026

O carregamento do perfil redirecionava uma empresa com teste pausado para o Portal antes que ela pudesse escolher um plano. O redirecionamento automático foi removido. O Portal passou a abrir por uma ação explícita de cobrança. O reteste confirmou o acesso à tela Minha assinatura e a abertura do Checkout mensal pelo botão de contratação nos dois planos.

As páginas do Checkout retornaram HTTP 200. No Chromium e no Edge em execução visível, o Stripe exibiu o resumo da contratação sem renderizar os campos de cartão ou o botão de pagamento. As duas tentativas autenticadas no Chromium expiraram nessa etapa. A conclusão de pagamento, a exibição da recusa e o retorno a partir do Checkout continuam pendentes.

O reteste local de regressão passou em 21 casos de usuários, Checkout, autorização e webhooks. O teste de criação de usuário recebeu o stub para o serviço de grupos usado pelo fluxo atual.

O reteste integrado do Portal passou para CPF e CNPJ. A jornada autenticada verificou a oferta mensal, o status ativo e o link de cada fatura paga pelo valor do plano. A contratação preparada com NeriTech Pro foi alterada para Ultra pelo Portal, e o Chromium confirmou o novo plano ativo após voltar à tela Minha assinatura. O teste usou assinaturas sintéticas pagas pela API como ponto de partida. A validação do webhook permanente aguarda a URL pública do backend de homologação.

A tela Minha assinatura recebeu as abas Início, Pagamentos e faturas e Planos no padrão de Empresa. O teste autenticado em Chromium confirmou o resumo padrão, a exibição de um painel por vez, a seleção por clique e por teclado e o acesso a Planos em 320 px.

## Áreas alteradas

| Área | Arquivos e dependências |
|---|---|
| Landing page | `trial-form.tsx`, `trial-fields.ts`, `trial-api.ts`, página do teste grátis e catálogo mensal |
| Administração / Assinatura | `assinatura.html` e `assinatura.ts` |
| Empresa, Funcionários e acesso | `TrialController`, `TrialService`, `ElegibilidadeTesteService`, `EmpresaService`, `AuthService` e `EmailService` |
| Catálogo e ciclo Stripe | `StripeCatalogoService`, `StripeTrialService`, `StripeClienteService`, `StripeCheckoutService`, `StripePortalService`, `StripeAssinaturaService` e `StripeWebhookService` |
| Callbacks e notificações | `StripeWebhookController`, filtros HTTP, `AssinaturaReconciliationScheduler` e `NotificacaoAssinaturaDispatcher` |
| Configuração | `application.yml`, `application-prod.yml`, ambiente do backend no Compose e `CONFIGURACAO_SEGREDOS.md` |
| Migrações | V12 para documento único e V13 para novas tentativas de notificação |
| Testes e CI | Suítes Java de cadastro, autenticação, e-mail, catálogo e Stripe, casos Playwright separados e `assinaturas-quality.yml` |

## Ocorrências da homologação

- A autenticação TLS do SDK no Windows exigiu o repositório de certificados do sistema.
- O callback Stripe chegou sem cabeçalho de empresa. O filtro passou a liberar a rota específica, cuja assinatura é validada pelo controlador.
- Os eventos usam a versão definida na conta Stripe. A aplicação lê a referência do evento assinado e consulta o objeto atual na versão do SDK.
- O formatador global da API tentava envolver a resposta textual do webhook. A rota passou a devolver apenas o status HTTP. O teste verifica o status 200 para o mesmo evento gravado no banco.
- Uma reativação concorrente com webhook encontrou conflito de versão no PostgreSQL. Checkout, ações de cobrança e reconciliação passam a compartilhar o bloqueio da empresa.
- O teste de permissões deixava o contexto da empresa ativo para a suíte de Funcionários. O teste passou a limpar o contexto ao concluir.

## Execução

```bash
cd backend
mvn -B test -Dtest=TrialSimplificadoIntegrationTest,TrialServiceValidationTest,TrialActivationEmailTest,DocumentoSegurancaServiceTest,PlanoAssinaturaPublicTest,StripeCheckoutServiceTest,StripeWebhookControllerTest,StripeWebhookServiceTest,StripeOperacaoIdempotenciaServiceTest,AuthControllerTest,AutorizacaoAssinaturaServiceTest
```

```bash
cd FrontEnd
yarn playwright test --config playwright/trial-landing.config.ts
```

O teste com Stripe real é opt-in por `STRIPE_HOMOLOGACAO_REAL=true`. Use banco novo isolado, credencial de sandbox, os dois preços mensais e o Portal do mesmo ambiente. Para receber eventos reais localmente, informe o executável da Stripe CLI em `STRIPE_HOMOLOGACAO_CLI` e injete o segredo temporário de `stripe listen --print-secret` no processo por `STRIPE_WEBHOOK_SECRET`. A CLI deve estar autenticada em sandbox. Nenhum segredo deve aparecer nos relatórios de teste.

Para incluir a jornada autenticada no Chromium, execute o Angular em desenvolvimento com `yarn ng serve --host 127.0.0.1 --port 43188`, instale o Chromium do Playwright e defina `STRIPE_HOMOLOGACAO_WEB=http://127.0.0.1:43188` antes de executar `TrialStripeSandboxIntegrationTest` no backend. O teste encaminha as chamadas da interface ao backend isolado, usa credenciais sintéticas e confere o resultado local após o retorno do Checkout e do Portal.

Com `STRIPE_HOMOLOGACAO_PORTAL=true`, o teste prepara uma assinatura paga pela API do sandbox, valida a fatura e seu webhook e percorre o Portal a partir da tela Minha assinatura. Esse modo cobre a sincronização da fatura e o Portal com forma de pagamento de teste já cadastrada.

O workflow `assinaturas-quality.yml` está preparado para executar os testes locais na branch `master`. Consulte [Configuração de Segredos](../../../backend/CONFIGURACAO_SEGREDOS.md) para as demais variáveis.

Referências para homologação em sandbox. [Webhooks pela Stripe CLI](https://docs.stripe.com/cli/listen), [assinaturas sem método de pagamento](https://docs.stripe.com/billing/subscriptions/trials) e [métodos de pagamento de teste](https://docs.stripe.com/testing).
