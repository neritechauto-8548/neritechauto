# Validação de Gestão de Clientes

Tela `/cliente/listar` e fluxo até o cadastro individual, a partir do cartão
**01. Gerenciar clientes**. A auditoria usou uma conta administrativa e
registros fictícios, com Angular, API Spring Boot e PostgreSQL 16 em localhost.
O Flyway aplicou a estrutura até a V372 no banco isolado. A consulta passou a
reconhecer documentos legados, preservando as linhas existentes.
[Cartão de referência](https://trello.com/c/roIpK9sb/117-01-gerenciar-clientes)

## Ajustes realizados

- CPF e CNPJ passaram a ser validados e guardados sem máscara. CNPJ
  alfanumérico é normalizado em maiúsculas. A verificação de duplicidade
  considera o documento normalizado na própria oficina e reconhece registros
  antigos com máscara. O conflito retorna HTTP 409.
- A pesquisa avançada da API passou a aplicar os filtros de razão social
  e CNPJ. A busca geral mantém o reconhecimento de documentos com
  e sem máscara.
- A listagem e o cadastro passaram a usar fundos e campos do tema escuro.
  O toast global da aplicação ganha prioridade sobre os drawers de clientes.
  O seletor de categoria passou a respeitar a largura de sua coluna.

## Resultados

| Cenário | Evidência |
| --- | --- |
| Cadastro de PF e PJ na API | HTTP 201 nos dois casos. Os documentos voltaram sem máscara. |
| CPF duplicado com outra formatação | HTTP 201 na primeira execução, antes da correção. HTTP 409 após a correção. |
| CNPJ inválido | HTTP 400 na API local. |
| Filtros por razão social e CNPJ | Um resultado para cada filtro correspondente. Razão social inexistente retornou zero resultados. |
| Acesso sem sessão | A listagem devolveu HTTP 403. |
| Dados e vínculo de contato entre oficinas | Os testes com PostgreSQL confirmaram busca e leitura restritas, inclusive com o mesmo CPF em duas oficinas. |
| Cadastro PF no Chromium | CPF inválido rejeitado. O cadastro fictício foi criado, pesquisado, editado, recarregado e excluído com confirmação. Cancelar a exclusão preservou o cadastro. |
| Cadastro PJ no Chromium | Razão social reaberta após recarregar a página. O filtro por nome fantasia retornou o cadastro. O contato persistiu, e um veículo manual foi criado já vinculado ao cliente. |
| Tema e responsividade | O Chromium confirmou negrito no campo de pesquisa, fundos escuros na listagem, abas e filtro, e toast acima do drawer. O botão Cadastrar cliente permaneceu visível em 320, 768 e 1440 px. |
| Zoom e teclado | No zoom nativo de 200% do Chromium, a área útil foi de 720 × 450 px. O botão de cadastro permaneceu visível. O drawer abriu com Enter e o foco permaneceu dentro do painel ao pressionar Tab. |
| Testes de backend | 13 aprovados, dos quais três com PostgreSQL. A execução encerrou com `BUILD SUCCESS`. |
| Testes Angular | Três aprovados. Os cenários cobrem organização de colunas, intervalo inválido e aplicação de filtros. |
| Build frontend | Build de desenvolvimento concluído. |

Os contratos HTTP ficam em `backend/target/clientes-api-final.json`. Os
registros da compilação e dos testes ficam em
`backend/target/clientes-validacao-final.log`,
`FrontEnd/test-results/clientes-angular.log` e
`FrontEnd/test-results/clientes-build.log`. Os três fluxos E2E passaram
no build final do Chromium. O log fica em
`FrontEnd/test-results/clientes-e2e-paleta.log` e as capturas em
`FrontEnd/test-results/clientes-e2e-paleta/`. As capturas do zoom nativo
são `FrontEnd/test-results/clientes-listagem-zoom-200.png` e
`FrontEnd/test-results/clientes-cadastro-zoom-200.png`.

## Pontos para completar o aceite

- Comparação com a captura visual aprovada. O cartão descreve a referência
  e a validação atual tem capturas do aplicativo em execução.
- Matriz de permissões com contas de papéis diferentes e verificação completa
  de acessibilidade.
- Registros duplicados anteriores à correção exigem conciliação antes de
  qualquer migração. A validação atual bloqueia novas duplicidades.
- O botão **Importar CSV** baixa um modelo. A tela atual tem somente a
  etapa de download do arquivo.
- Quando o documento inválido perde o foco no momento de salvar, o aviso de
  validação e o erro do envio podem aparecer juntos. Na validação local, o
  shell também permaneceu em carregamento em uma primeira navegação e abriu
  após recarregar a página.
