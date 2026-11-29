# Funcionários

- Entrada em `/configuracoes/colaboradores` com listagem, pesquisa, filtros avançados, colunas selecionáveis, paginação, exportação e drawer de cadastro.
- O detalhe divide identificação, dados profissionais, EPIs e contatos. A conta de acesso é opcional. A API usa CPF normalizado por empresa e verifica cargo, departamento e usuário. O vínculo com conta exige permissão de usuários.
- A V8 protege CPF, vínculo único de usuário e histórico contra exclusão cascata ou nulificação. A atualização usa versão para impedir sobrescrita concorrente.
- Cargos inativos permanecem visíveis no vínculo existente. O seletor de novos vínculos carrega cargos ativos.
- Inativação, demissão e aposentadoria bloqueiam o acesso da conta vinculada e revogam as sessões vigentes na mudança de situação. O vínculo cadastral é preservado. A alteração que repercute na conta exige permissão de edição de usuários.
- Cadastros legados com situação nula preservam o acesso definido na conta. Atribuições operacionais novas continuam exigindo situação ativa.
- O cadastro do documento exige o funcionário da empresa e autorização de gestão. Consultas e alterações localizam o documento por meio do funcionário da empresa autenticada. O PostgreSQL confirmou a gravação do metadado e os testes confirmaram o bloqueio de leitura e exclusão por outra empresa.
- O Playwright em Chromium aprovou cadastro, validação de CPF, edição, persistência após recarga, inativação, reativação e exclusão de funcionário de teste, além de paginação, ordenação, exportação, dados profissionais e contatos. O cadastro foi exercitado a 320, 768 e 1440 px, com fechamento por Escape. `FuncionarioTenantIntegrationTest` e `FuncionarioReferenciaIntegracaoTest` exercitam CPF duplicado concorrente, escopo, filtros, proteção de registros e referências operacionais.
- Ainda faltam a passagem completa de documentos pessoais e a jornada conjunta com Agenda, Oficina, Pátio e Gestão de Usuários.

## Reteste de 26/11/2026

- Os oito casos de `FuncionarioTenantIntegrationTest` e `FuncionarioReferenciaIntegracaoTest` passaram com Flyway V1–V13 e PostgreSQL isolado. O teste de documentos confirmou gravação de metadados, permissão e isolamento por empresa. A ficha ainda não oferece envio e consulta de anexos de documentos pessoais. O cenário F07 segue parcial.
- O Chromium confirmou cadastro, filtro, edição, mensagem de falha offline, retentativa de salvamento, inativação, reativação, exclusão, paginação, exportação, dados profissionais e contatos. Em 320, 768 e 1440 px, o foco permaneceu no drawer em Tab e Shift+Tab, o botão de cadastro ficou visível e Escape fechou o painel.
- O chat flutuante interceptava o clique no toast de erro quando a conexão caía. A inclusão automática do widget no sistema foi removida. O reteste fechou o toast global e salvou após restabelecer a conexão.
- O teste fez upload de um PNG sintético e recarregou a ficha. A busca autenticada da foto respondeu HTTP 200, o Chromium decodificou a miniatura e a abertura por Enter levou ao overlay global. O botão Fechar ficou acima do cabeçalho e devolveu o foco à miniatura. A alteração de foto ficou registrada com autor na auditoria.
- A criação opcional de usuário pela ficha persistiu o grupo e o vínculo. A conta de teste autenticou, consultou o próprio perfil e recebeu HTTP 403 ao pedir a listagem de funcionários. A ação Desativar na ficha revogou o acesso, bloqueou novo login e preservou o vínculo após recarga.
- A API rejeitou a data de desligamento anterior à admissão com HTTP 400. O desligamento válido preservou o vínculo cadastral, revogou a sessão ativa e bloqueou novo login. A reativação direta respondeu HTTP 409. A ficha oferece a ação Desativar. O lançamento do desligamento com data foi testado pela API.
- A listagem exige o parâmetro `empresaId`. Uma requisição exploratória sem o parâmetro retornou HTTP 500. A jornada do navegador usa o parâmetro e foi retestada com autorização válida e com a conta restrita.
- As quatro verificações das suítes complementares de Usuários e RBAC ficaram em aberto. Os cenários incluem fixtures que usam rotas e tabelas legadas de funções e empresas sem assinatura ativa. Os testes direcionados de Funcionários e as sessões reais do Chromium forneceram a evidência de acesso desta rodada.
