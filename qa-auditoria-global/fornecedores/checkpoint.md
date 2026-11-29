# Validação de Fornecedores

Rota ativa `/fornecedor/lista`, componente `FornecedorReferenciaComponent`.
O módulo possui cadastro PF/PJ, contatos, devoluções, créditos, importação e
exportação CSV. Os fluxos de produtos, compras, estoque, cotações, fiscal e
financeiro continuam nos respectivos módulos.

## Correções implementadas

- Máscaras PF/PJ e validação dos documentos com os validadores compartilhados.
- Validação dos caracteres originais no servidor antes da normalização e remoção
  de espaços nas extremidades dos nomes.
- Pesquisa com CPF/CNPJ formatado, filtros que só entram em vigor ao aplicar,
  ordenação e exportação coerente com a listagem.
- Inativação confirmada e atualização da situação com os dados da última versão
  carregada, preservando o rascunho aberto.
- Proteção de campos de CSV que podem ser interpretados como fórmulas.
- Estilos de tema escuro e peso de texto em listagem, detalhe e painéis.
- Botão Novo fornecedor separado da classe global de título, com a mesma
  altura e tipografia da ação em Seguradoras. Breadcrumb interno removido da
  listagem.
- Cadastro, contatos, filtros e importação anexados ao overlay CDK. Toast
  raiz, foco no painel e retorno de foco ao fechar.
- Consulta de CEP pelo serviço compartilhado, sem impedir endereço manual.

## Evidências e pendências

- PostgreSQL 15.4 em loopback na porta 5434. Consulta somente leitura em
  `nerisys.public` confirmou os índices de CPF e CNPJ por empresa.
- Banco exclusivo `neritech_fornecedores_1128094718_test` recebeu as 16 migrações
  existentes pelo Flyway. Nenhuma migração nova foi necessária nesta rodada.
- Os testes unitários Java de vínculo produto/fornecedor e documentos passaram
  (5 casos).
- A conta padrão de Playwright devolveu HTTP 401. A conta de QA da Oficina A
  autenticou pela interface. A primeira execução expôs espera inadequada pela
  carga de recursos e um seletor desatualizado após a troca para o CDK. Os
  testes foram ajustados para esperar os elementos da tela.
- A suíte de integração de Fornecedores passou com 5 casos no PostgreSQL local.
  Inclui duplicidade por empresa, separação de contatos, preservação de pedidos,
  auditoria de situação e contatos, permissões e conflito de versão.
- Angular aprovou 15 casos, incluindo quatro testes do fluxo de CEP.
- Execução final no Chromium com 17 aprovações, incluindo CRUD PF, criação
  PJ com CNPJ alfanumérico, duplicidade com toast sobre o drawer, máscara,
  filtros e as 12 combinações de largura, tema e tipografia. O botão Cancelar
  que estava cortado em 320 px foi corrigido e revalidado. As capturas estão
  em `FrontEnd/test-results/fornecedores-entrega`.
- Não há campos bancários na tela geral. As operações bancárias seguem no
  Financeiro. Integrações fiscal, financeira, de estoque, devolução e cotação
  exigem cenários próprios para confirmar preservação histórica.

O próximo passo é validar os cenários da matriz que ainda estão parciais ou
pendentes, incluindo regressão financeira e fiscal, integração de
cotações e devoluções, contatos na interface, contraste, zoom, teclado
completo e persistência de preferências.
