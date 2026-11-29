# Validação local de Fornecedores

A validação abrange a rota `/fornecedor/lista` e o cadastro, os contatos e
as consultas relacionadas. A matriz contém os 120 cenários do roteiro.
O resultado integral segue pendente. A matriz registra 48 aprovados
de 117 aplicáveis (41,0%), 13 parciais, 56 pendentes e três não aplicáveis.
Um cenário parcial fica fora dos aprovados.

## Alterações

- Máscaras e validação de CPF e CNPJ numérico ou alfanumérico. Pesquisa
  com ou sem formatação, filtros independentes, ordenação e exportação com
  proteção de células que podem ser interpretadas como fórmulas.
- Inativação com confirmação, preservação do rascunho de edição e uso da
  versão carregada. O servidor preserva pedidos existentes e bloqueia
  a inclusão de pedidos com fornecedor inativo.
- Breadcrumb interno removido. Botão Novo fornecedor com a tipografia de
  ação, desacoplado da fonte de título.
- Cadastro, filtros, contatos e importação no overlay CDK. O toast raiz
  fica sobre o painel. Em telas estreitas, o rodapé acomoda os botões e
  os estados de listagem ficam fora da rolagem horizontal da tabela.
- Consulta de CEP pelo serviço compartilhado, preenchimento manual e
  proteção contra resposta atrasada que substituiria uma edição do usuário.
- Correções de compilação no cadastro de Seguradoras e remoção da folha de
  ícones externa redundante no HTML inicial. A fonte de ícones local já
  existe no projeto.

## Persistência e integrações

| Área | Evidência |
| --- | --- |
| PostgreSQL e Flyway | Banco local de desenvolvimento confirmado em leitura. Os 16 scripts vigentes foram aplicados ao banco exclusivo da integração. Sem migração nova. |
| Compras | Pedido com registro ativo criado no teste de integração. Pedido histórico preservado após a inativação. Exclusão bloqueada com vínculo e novo pedido bloqueado com fornecedor inativo. |
| Produtos e estoque | Teste unitário da associação produto e fornecedor. Saldo, custo histórico e recebimento ainda precisam de regressão ponta a ponta. |
| Cotações e devoluções | Rotas, serviços e relações de banco localizados. Fluxos completos de proposta, conversão, recebimento e devolução ainda sem evidência. |
| Financeiro e fiscal | A API geral rejeita dados bancários e o mapper omite seus valores. Contas a pagar, pagamentos, créditos e preservação fiscal ainda precisam de cenários próprios. |
| Isolamento e permissões | Banco com índices de documento por empresa. Suíte de integração com duas empresas de teste, contatos separados, acesso negado para operações não autorizadas e conflito de versão. |
| Auditoria | Mudança de situação e criação de contato conferidas na tabela de auditoria. |

## Evidência de navegador

O Chromium autenticou pela interface com a conta de QA da Oficina A.
O build de desenvolvimento ficou disponível em `http://127.0.0.1:4218/fornecedor/lista`.
As 29 capturas da execução final ficam em
`FrontEnd/test-results/fornecedores-entrega`. Os artefatos de sessão são
ignorados pelo Git.

Na primeira execução do build, todos os 12 casos de tema e tipografia passaram
nas asserções. A inspeção das imagens encontrou o botão Cancelar cortado a
320 px e o toast sobre os botões do rodapé. A execução final confirmou os
limites do botão e a posição do toast após as correções.

| Configuração | 320 px | 768 px | 1440 px |
| --- | --- | --- | --- |
| Claro | Aprovado | Aprovado | Aprovado |
| Claro com negrito | Aprovado | Aprovado | Aprovado |
| Escuro | Aprovado | Aprovado | Aprovado |
| Escuro com negrito | Aprovado | Aprovado | Aprovado |

A tabela se refere à listagem e ao cadastro, incluindo a altura de 42 px
do botão Novo fornecedor, o peso dos títulos, o fundo e o fechamento por
Escape. Os demais painéis e a persistência de preferências seguem pendentes.

O cenário PF passou. Ele criou um registro sem documento,
preencheu endereço com número `S/N`, editou, recarregou, desativou, reativou,
cancelou uma exclusão e confirmou a exclusão. O cenário PJ criou um CNPJ com
letras e comprovou o toast de duplicidade visível acima do drawer. A primeira
execução do cenário PJ parou na limpeza do registro fictício por um seletor
ambíguo, e a segunda aguardou por tempo insuficiente a abertura do detalhe.
Os dois registros das tentativas foram removidos e os dois cenários passaram
na execução final. Os filtros também foram aplicados, cancelados e limpos
pela interface.

## Testes

- O Playwright no Chromium aprovou 17 casos com autenticação real na
  execução final. A carga da rota no servidor com recarga automática foi
  intermitente em rodadas anteriores. A suíte final usou o build separado.
- A integração Java com PostgreSQL local isolado aprovou cinco casos.
- As suítes unitárias Java de produtos e documentos aprovaram cinco casos.
- O Angular aprovou 15 casos de cadastro, serviço e validadores, incluindo
  quatro regressões de CEP.
- As execuções consolidadas tiveram 42 aprovações e zero reprovações.
  Permanecem 56 cenários pendentes e 13 com evidência parcial na matriz.
- Compilação Angular de desenvolvimento e verificação de templates concluídas.
- Validação de contraste, zoom, auditoria de acessibilidade completa e
  desempenho pendentes. A matriz registra todas as demais lacunas.

## Arquivos principais

- `FrontEnd/src/app/routes/fornecedor/fornecedor-referencia/`
- `FrontEnd/src/app/routes/configuracoes/seguradoras/seguradoras.ts`
- `FrontEnd/src/styles.scss` e `FrontEnd/src/index.html`
- `FrontEnd/tests/fornecedores.spec.ts`
- `backend/src/main/java/com/neritech/saas/produtoServico/service/FornecedorService.java`
- `backend/src/main/java/com/neritech/saas/produtoServico/repository/FornecedorRepository.java`
- `backend/src/test/java/com/neritech/saas/produtoServico/FornecedorTenantIntegrationTest.java`
