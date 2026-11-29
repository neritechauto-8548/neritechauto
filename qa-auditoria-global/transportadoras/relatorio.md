# Validação local de Transportadoras

A homologação está parcial. Foram exercitados o cadastro, a listagem e as
regras do vínculo existente com compras. A matriz detalha a cobertura das
integrações e os cenários ainda pendentes.

Dos 132 cenários aplicáveis, 73 foram aprovados (55,3%), 14 tiveram cobertura
parcial e 45 ficaram pendentes. Oito dos 140 cenários foram classificados como
não aplicáveis com justificativa na matriz.

## Cadastro e listagem

- CPF e CNPJ passaram a usar os validadores compartilhados. A máscara
  preserva letras do CNPJ e a API valida o documento antes de normalizar.
  Pesquisa por documento aceita a forma com pontuação.
- O formulário diferencia nome completo, razão social e nome fantasia.
  Os campos de contato principal, telefone, e-mail, modalidade e situação
  foram ligados ao contrato existente. O CEP usa o serviço compartilhado,
  com preenchimento manual do endereço e suporte a `S/N`.
- O filtro só entra em vigor ao aplicar. A listagem envia a ordenação ao
  servidor e carrega o resumo de compras com uma consulta para a página.
- O formulário e o filtro usam o overlay do CDK, com controle de foco,
  Escape e toast global. A listagem e os painéis receberam estilos para
  claro, escuro e negrito, além de ajustes para telas estreitas.
- A revisão de navegador encontrou dois problemas adicionais. Uma resposta
  tardia de CEP podia mudar o campo de cidade após a escolha de digitar,
  e o placeholder claro prevalecia no tema escuro. A seleção manual agora
  invalida a consulta em andamento e a cor do placeholder deriva do tema.
  O aviso de CEP tem espaço reservado para evitar o deslocamento do botão
  “Digitar cidade” entre o pressionamento e a liberação do mouse.
- O contraste calculado do cabeçalho claro passou de 3,05:1 para 6,32:1.
  As cores definidas para o placeholder dão 4,76:1 no claro e 6,71:1
  no escuro. A suíte mede no navegador os pares de cores efetivamente
  aplicados nesses elementos.

## Regras de negócio e integrações

| Área | Resultado |
| --- | --- |
| Cadastro compartilhado | Utilizar o mesmo documento adiciona o papel logístico ao fornecedor existente e preserva o cadastro mestre. A remoção retira o papel e mantém o fornecedor. |
| Compras | Pedidos vinculados impedem a remoção. Inativação mantém o pedido histórico e seu número fiscal e bloqueia novos vínculos. A integração confere também a edição versionada. A API de vínculo está disponível e a interface de Compras ainda não a consome. |
| Cotações | A tela e o contrato de Transportadoras não expõem indicação ou seleção de transportadora em cotação. A regressão de cotações segue pendente. |
| Entregas e devoluções | A referência à transportadora permanece no pedido existente. Entrega parcial, devolução e troca da transportadora em operação ainda precisam de teste integrado. |
| Concorrência | Alteração, remoção e vínculo bloqueiam o mesmo registro da transportadora durante a transação. Teste de carga concorrente segue pendente. |
| Dados históricos | Alterações de documento e tipo de pessoa são rejeitadas com pedidos, lançamentos de compra ou referências financeiras. |
| Rastreio | A API existente armazena o código no pedido. O cadastro não oferece consulta de status nem links de rastreamento. |
| Frete | A modalidade do cadastro descreve o transporte. A API de vínculo altera a transportadora e o código de rastreio do pedido. Regras de valor, responsabilidade, cobrança, arredondamento e rateio de frete precisam de testes em Compras. |
| Operações | Guincho e transporte de veículos não têm vínculo comprovado a este cadastro. |
| Financeiro e fiscal | A API de Transportadoras não expõe dados bancários. A preservação do número fiscal do pedido foi verificada. Pagamentos, lançamentos e documentos fiscais precisam de validação integrada. |
| Multiempresa e permissões | A suíte PostgreSQL verificou listagem por empresa, perfis de acesso, edição e vínculo com pedidos de cada empresa. |
| Auditoria | A leitura direta do PostgreSQL isolado confirmou 96 eventos de atualização e um de remoção no contexto `ADM-010`. |

## Ambiente

O PostgreSQL de desenvolvimento foi confirmado em modo somente leitura em
`127.0.0.1:5434/nerisys`. A suíte Java usou o banco isolado
`neritech_fornecedores_1128094718_test`. Não foi criada nenhuma migração.
Ao iniciar o backend atualizado de desenvolvimento, o Flyway aplicou no
banco local as migrações já existentes V14 a V16 que estavam pendentes.
Foram conferidos os índices de CPF e CNPJ por empresa, de transportadoras
por região e de pedidos por transportadora e empresa.

A conta anterior da Oficina A recebeu HTTP 401 no backend atualizado.
A execução do Playwright prepara uma conta fictícia com senha gerada
por execução. A credencial passa por variáveis de ambiente e o login
ocorre pela interface no banco isolado.

O frontend de QA está ativo em
`http://127.0.0.1:4219/configuracoes/transportadoras`, com o backend isolado
em `127.0.0.1:8083`. A massa dos testes de cadastro no navegador foi removida
pela interface.

## Arquivos alterados

- Frontend da rota `FrontEnd/src/app/routes/configuracoes/transportadoras/`,
  incluindo template, estilos, serviço e teste de componente.
- Estilos do overlay e do toast em `FrontEnd/src/styles.scss` e cenários
  do Chromium em `FrontEnd/tests/transportadoras.spec.ts`.
- Contrato `TransportadoraRequest.java`, `TransportadoraService.java` e
  `FornecedorRepository.java` no backend de Produtos e Serviços.
- Integração PostgreSQL em `TransportadoraTenantIntegrationTest.java`.

## Evidências

- Foram aprovados 36 testes automatizados distintos: 18 no Chromium, 11 no
  Angular e sete no Java. Cada caso teve sucesso na última execução. A
  reexecução focada após a correção do modal e do toast aprovou seis testes
  no Chromium e está em `FrontEnd/test-results/transportadoras-camada/`.
- Cinco testes Java de integração com PostgreSQL e dois testes Java de
  documentos aprovados.
- Onze testes Angular aprovados no Chrome Headless, incluindo três testes
  de preenchimento manual e falha de consulta de CEP.
- Dezessete testes Playwright aprovados no Chromium com autenticação real,
  incluindo criação e edição de PF, busca por CPF mascarado, inativação,
  reativação, exclusão do papel logístico, recuperação após falha de rede e
  persistência das preferências de tema e negrito. A tela de Fornecedores
  confirmou a preservação do cadastro mestre antes da limpeza da massa fictícia.
- O cenário adicional de PJ salvou CNPJ alfanumérico, contato e modalidade,
  impediu envio com e-mail inválido e confirmou HTTP 409 para CNPJ duplicado.
  O Chromium confirmou pelo ponto central da notificação que o toast ficava
  acima do cadastro. A captura está em `FrontEnd/test-results/transportadoras-pj/`.
- A matriz em `matriz.csv` enumera os 140 cenários do roteiro, incluindo 45
  pendentes e 14 com verificação parcial.

## Resultado visual

Cada célula cobre listagem, cadastro, CPF inválido, filtro avançado e estado
vazio no Chromium. Mediu-se o contraste de 4,5:1 ou mais no botão principal,
cabeçalho da tabela e placeholder do CPF. Os botões do rodapé ficaram dentro
da largura disponível nas 12 combinações.

| Configuração | 320 px | 768 px | 1440 px | Status |
| --- | --- | --- | --- | --- |
| Claro | Aprovado | Aprovado | Aprovado | Aprovado nos estados acima |
| Claro com negrito | Aprovado | Aprovado | Aprovado | Aprovado nos estados acima |
| Escuro | Aprovado | Aprovado | Aprovado | Aprovado nos estados acima |
| Escuro com negrito | Aprovado | Aprovado | Aprovado | Aprovado nos estados acima |

As 67 capturas da rodada abrangem também cadastro PJ, edição, confirmação,
carregamento e erro de rede. A inspeção da primeira captura de confirmação
encontrou superfícies brancas e toast abaixo da máscara. O estilo foi ajustado
no contexto de Transportadoras. A reexecução confirmou fundo escuro na
confirmação, texto legível e o toast em primeiro plano. As capturas da matriz
estão em `FrontEnd/test-results/transportadoras-entrega/` e as capturas
atualizadas da confirmação e do toast constam em
`FrontEnd/test-results/transportadoras-camada/`.

O Escape fecha o cadastro e devolve o foco ao botão que o abriu. A trilha
completa por teclado, os leitores de tela, o zoom de 200% e o contraste de
todos os componentes ainda precisam de verificação. Falta também verificar
edição, confirmação, erro e carregamento em cada combinação da tabela.

Em uma execução, a indisponibilidade de consulta externa exibiu a orientação
de preenchimento manual e acumulou notificações genéricas no serviço de toast
compartilhado. O cadastro com endereço manual foi concluído.
