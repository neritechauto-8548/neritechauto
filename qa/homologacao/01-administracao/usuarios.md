# Usuários

Reteste de 26/11/2026 no Angular, Chromium e PostgreSQL isolado, com dois cadastros de empresa fictícios. A referência funcional foi o cartão de gerenciamento de usuários do quadro Desenvolvimento das Telas. [Cartão de Usuários](https://trello.com/c/47hCfE75)

## Alterações verificadas

- A tela passou a pedir confirmação global antes de inativar uma conta e informa o bloqueio de acesso e o encerramento das sessões. Salvar, alterar situação e consultar histórico usam o toast global.
- A mudança de situação consulta o cadastro atualizado antes da gravação. Um login recente altera a versão da conta ao registrar o último acesso. O backend continua rejeitando gravações com versão desatualizada.
- Os modais de cadastro e histórico mantêm o foco dentro do diálogo. O teste do cadastro confirmou Tab, Shift+Tab e Escape em 320, 768 e 1440 px. Os ícones decorativos dos botões ficam fora do nome acessível.
- Duas sessões reais no Chromium confirmaram listagens distintas por empresa. A edição direta de um usuário da outra empresa respondeu HTTP 404, e a sessão proprietária abriu o cadastro correspondente.

## Jornada de cadastro e situação

O Chromium confirmou cadastro com grupo e funcionário, validação da confirmação de senha, edição de e-mail e persistência após recarga. O histórico exibiu `INSERT` e `UPDATE` com autor. A conta criada abriu o próprio perfil e recebeu HTTP 403 ao consultar a lista administrativa. Cancelar a inativação preservou o acesso. Confirmar encerrou a sessão e bloqueou novo login. A reativação permitiu autenticar novamente com as mesmas credenciais de teste.

Os três cenários de `usuarios.spec.ts` passaram em execuções direcionadas, incluindo os retestes de teclado e isolamento.

## Regressão Java

Os 28 testes passaram em `UsuarioFuncaoTenantIntegrationTest`, `RbacTenantIntegrationTest`, `UsuarioServiceTest`, `GrupoUsuarioServiceTest`, `UsuarioControllerTest`, `GrupoUsuarioControllerTest` e `FuncionarioTenantIntegrationTest`. Os testes usaram o vínculo atual por `grupo_id`, grupos predefinidos com permissões reais e empresas com assinatura ativa.

As provas incluem rejeição de vínculo com grupo de outra empresa, controle de delegação, recusa de promoção administrativa, proteção do último administrador, bloqueio ao reutilizar uma sessão revogada, conflito com versão antiga e gravação de grupos com permissões válidas. O teste unitário limpa o contexto de empresa para preservar a execução conjunta com Funcionários.

O cartão consultado não tinha imagem anexada para comparação visual. A interface foi exercitada funcionalmente nos três tamanhos de tela.
