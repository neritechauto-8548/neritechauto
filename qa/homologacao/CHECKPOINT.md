# Etapa 01.02 · Funcionários e dependências

As quatro páginas partem de **Gestão de pessoas → Funcionários**. Cargos e EPIs usam rotas de configuração. Comissões usa a rota do Financeiro.

O trabalho foi feito na cópia de trabalho existente `neritech/master`. As alterações anteriores da cópia foram preservadas. As evidências desta etapa usam o diretório `01-administracao/02-funcionarios`.

O PostgreSQL isolado de homologação usou `127.0.0.1:55432` e o banco `neritech_rh_test`. O Flyway aplicou V1–V11 nessa instância. A V11 acrescenta quantidade, chave de repetição e histórico de movimentos aos EPIs. A instância foi encerrada e seus dados foram preservados em `backend/.local/qa-rh-0102-pg`.

## Evidências de 25/11/2026

| Execução | Resultado |
|---|---|
| Build Angular em configuração de desenvolvimento | Bundle gerado |
| Karma em Chrome Headless | 9 testes unitários de Funcionários, EPIs e Financeiro aprovados |
| Playwright em Chromium com login pelo formulário | 4 casos aprovados após reteste, incluindo 320, 768 e 1440 px no cadastro de funcionário |
| Integração Java com PostgreSQL 16 | 15 casos aprovados em execuções direcionadas. 2 de EPI, 7 de Funcionários e dependências, 1 de referência operacional, 1 de Cargos e 4 de quitação |
| Flyway | V11 confirmada na tabela de histórico do banco isolado |

O teste de Cargos expôs divergência de comparação de acentos em collation `C`. O teste de Funcionários encontrou situação nula em cadastro legado vinculado. Ambos passaram após as correções. O setup Playwright passou a persistir a sessão após confirmar token e empresa, e o caso de cadastro passou em reteste. O teste de documentos expôs um campo obrigatório do banco ausente no mapeamento JPA. O campo foi mapeado, com fallback para o tipo nos pedidos existentes. Após regenerar o mapper, o caso de gravação e isolamento de documentos passou.

## Retomada

A etapa está parcialmente homologada. A matriz identifica os grupos com evidência e as jornadas ainda em aberto. O fluxo de EPI exige substituição vinculada, integração com estoque e emissão de comprovante. O fluxo de comissão exige regra e evento gerador configuráveis, preservando a quitação do Financeiro. Documentos ainda exigem validação de armazenamento de arquivos pela interface.

## Funcionários — 26/11/2026

O reteste em PostgreSQL isolado aprovou oito casos Java do recorte de Funcionários e cinco cenários Chromium nas execuções direcionadas. F05 e I06 passaram. O navegador confirmou a criação opcional da conta, as permissões do grupo, a revogação de acesso ao inativar e o isolamento da listagem e do detalhe entre duas empresas. A API confirmou a validação da data e o desligamento formal com histórico preservado.

O widget flutuante foi removido após bloquear o toast. A foto ampliada foi movida ao overlay global e passou no reteste de upload, recarga, abertura pelo teclado e fechamento. F07 segue parcial pelo envio de anexos de documentos pessoais. I05 e I07 ganharam evidências de histórico e teclado no recorte de Funcionários. Consulte [as evidências da tela](01-administracao/02-funcionarios/01-funcionarios.md).

## Usuários — 26/11/2026

Seis cenários foram aprovados na matriz de Usuários. Passaram 28 casos Java na regressão conjunta com Funcionários e três cenários Chromium nas execuções direcionadas. Os quatro casos de permissões em aberto na rodada anterior passaram com as fixtures ajustadas ao grupo único. Na tela, a inativação pede confirmação e consulta a versão atual da conta antes de gravar. Consulte [as evidências de Usuários](01-administracao/usuarios.md).

## Assinaturas e Stripe — 25/11/2026

A oferta mensal de NeriTech Pro e NeriTech Ultra foi confirmada pela API do sandbox. O Portal foi configurado com os dois preços mensais. A landing page passou em dois cenários Chromium. O PostgreSQL isolado foi usado para validação do cadastro, da duplicidade e do token de ativação.

O teste por CLI encontrou bloqueio do callback pela validação de cabeçalho de empresa e incompatibilidade entre a versão do evento e a do SDK. A rota específica foi excluída do interceptor e o evento assinado passou a fornecer a referência para consultar o objeto atual no Stripe. No reteste, 34 testes Java passaram, incluindo os cadastros com CPF e CNPJ, o processamento dos webhooks e a abertura de Checkout pelo backend para cada plano mensal. As migrações V12 e V13 foram aplicadas ao banco isolado.

A mensagem de homologação foi aceita pelo SMTP e recebida na caixa de entrada indicada pelo responsável. Os retestes confirmaram HTTP 200 para webhooks reais, sincronização concorrente e onze testes direcionados de Empresa, Funcionários e permissões. A homologação segue parcial, com a conclusão do pagamento e a troca de plano na interface autenticada entre as etapas em aberto. Consulte [as evidências e a matriz de execução](01-administracao/assinatura-stripe.md).

## Assinaturas e Stripe — 26/11/2026

O redirecionamento automático do perfil para o Portal foi removido. Após o login com o teste pausado, o Chromium acessou Minha assinatura e abriu o Checkout mensal para Pro e Ultra. O Stripe exibiu o resumo da sessão, mas os campos de pagamento não foram renderizados no ambiente testado. A confirmação pelo Checkout permanece em aberto.

No fluxo de faturas pagas pela API do sandbox, os webhooks assinados de R$ 79,90 e R$ 230,00 receberam HTTP 200 e os valores foram conciliados em BRL no banco isolado. Os 21 testes de regressão de usuário e assinatura passaram. A validação de um webhook permanente depende de uma URL pública de homologação. Consulte [o relatório da assinatura](01-administracao/assinatura-stripe.md).

Os dois casos integrados do Portal passaram. A troca de Pro para Ultra foi confirmada na tela do Stripe e refletida em Minha assinatura. O Chromium também verificou o catálogo exclusivamente mensal e o link das faturas para os dois cadastros. A matriz registra 11 de 17 cenários aprovados e 6 parciais.

## Clientes — Solicitações dos clientes — 04/12/2026

Homologação direcionada na branch `neritech/master`: 11 de 12 controles aprovados e SC-03 bloqueado por falta de evidência integrada de veículo persistido. PostgreSQL DEV 16.16 e Flyway V385 validados. Playwright autenticado 1/1, Angular da tela/rota 9/9, guard de permissão 5/5, diálogo compartilhado 6/6 e teste de serviço backend 5/5. Transições com GET posterior, bloqueio de tenant divergente, axe nos dois temas e responsividade passaram. Consulte o [checkpoint e matriz da tela](04-clientes/solicitacoes-clientes/checkpoint.md) e as [evidências finais](04-clientes/solicitacoes-clientes/evidencias/execucao-final.md).

## Atendimento — Agenda — 04/12/2026

Homologação direcionada na branch `neritech/master`: 15 de 15 controles aplicáveis aprovados. Agenda é link ativo para perfis autorizados; Boletos bancários e Conciliação bancária permanecem placeholders “Em breve”. Catálogo: 39 seções aplicáveis, 3 não aplicáveis com justificativa. PostgreSQL DEV 16.16 e Flyway V385 validados. Angular da Agenda 7/7, navegação lateral 8/8 (Agenda ativa; dois placeholders financeiros), backend 5/5 e Playwright autenticado 2/2. O teste integrado confirmou isolamento, projeção, atualização, cancelamento lógico com leitura posterior, estados de UI e ausência de resíduos. Consulte o [checkpoint e a matriz da Agenda](02-atendimento/agenda/checkpoint.md) e as [evidências finais](02-atendimento/agenda/evidencias/execucao-final.md).


## Navegação — Remoção de Check-in e Check-out — 04/12/2026

O menu estático não oferece mais “Recepção / Check-in” nem “Entrega / Check-out”. O item genérico “Recepção”, as “Ordens de serviço”, a Agenda e os placeholders financeiros foram preservados. A validação do JSON confirmou os dois rótulos ausentes entre 58 itens; os testes direcionados da navegação passaram 8/8 em Chrome Headless. Mudança limitada à navegação: sem alteração de rotas, permissões, backend ou banco. Consulte o [checkpoint e a matriz do menu](menu/checkpoint.md).
