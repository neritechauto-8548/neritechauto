# Transportadoras

A rota ativa é `/configuracoes/transportadoras`. O Angular usa a API
`/v1/transportadoras`. No banco, o cadastro é um papel logístico sobre
`fornecedores`, com vínculos em `pedidos_fornecedor`. Não há tabela separada
para duplicar a identidade fiscal.

## Correções

- Máscaras CPF e CNPJ, incluindo letras, com os validadores compartilhados.
  O backend valida antes de normalizar e a listagem encontra documentos com
  ou sem formatação.
- Campos PF e PJ, contato principal, telefone, e-mail, modalidade e situação
  foram alinhados ao contrato existente. Estado usa as 27 UFs. A consulta
  de CEP oferece preenchimento manual e o número aceita `S/N`.
- Cancelamento de filtro descarta o rascunho. Ordenação vai para a API.
- Cadastro e filtros usam painel global do CDK, foco contido, tecla Escape
  e toast raiz. Listagem e painel respeitam tema escuro e negrito.
- A consulta de CEP respeita a edição manual. O aviso da consulta tem espaço
  reservado para evitar que o botão de cidade se desloque durante o clique.
- Ao reaproveitar um fornecedor, a criação do papel preserva seu cadastro.
  Ao remover o papel, o fornecedor continua existindo. Pedidos vinculados
  bloqueiam a remoção. Desativar mantém o histórico e bloqueia novos vínculos.
  A remoção e o vínculo usam bloqueio transacional da mesma transportadora.
- A listagem agrega o total de pedidos em uma consulta para a página.

## Ambiente e validação

- PostgreSQL 15.4 em `127.0.0.1:5434`, confirmado em somente leitura no banco
  `nerisys`. A integração usa o banco isolado de testes já existente.
- A branch local é `neritech/master`. Nenhuma migração nova foi necessária.
- A matriz em `matriz.csv` contém os 140 cenários do roteiro.
- A validação abrange a API administrativa e a integração existente com
  Compras. RNTRC, banco, Pix e consulta externa de rastreamento não constam
  no contrato atual de Transportadoras.

## Evidências e próximo ponto

- Suíte Java com PostgreSQL e validadores de documento, sete testes
  aprovados em `backend/target/transportadoras-qa.log`.
- Suíte Angular com máscaras e consulta de CEP, onze testes aprovados em
  `FrontEnd/test-results/transportadoras-angular-final.log`.
- O navegador autenticou pela interface, com conta fictícia no banco
  isolado. O servidor de QA atende em
  `http://127.0.0.1:4219/configuracoes/transportadoras`.
- Dezoito testes distintos aprovados no Chromium. A última reexecução focada
  confirmou seis casos, incluindo a confirmação no modo escuro e a posição
  do toast de CNPJ duplicado acima do cadastro.
- A matriz em `matriz.csv` tem 73 aprovados, 14 parciais, 45 pendentes e oito
  não aplicáveis. A próxima etapa depende dos fluxos de cotações, entregas,
  devoluções, financeiro e fiscal. O relatório descreve também os cenários
  pendentes de acessibilidade e desempenho sob volume.
