# Validação da tela Usuários

27/11/2026 · branch `neritech/master`

**Status de homologação local.** Foram comprovados os 55 critérios da matriz solicitada, com 111 verificações distintas aprovadas.

## Implementação

- A listagem usa pesquisa por nome, e-mail, login e grupo, filtro de situação, ordenação estável e páginas de 20, 50 ou 100 registros. A consulta em lote carrega os vínculos e convites da página.
- O cadastro admite uma identidade com nome próprio ou vinculada a um funcionário. O cargo vem do cadastro do funcionário. As permissões efetivas vêm do grupo de acesso configurável. O backend valida a empresa dos vínculos e a delegação das permissões.
- A edição exige a versão do registro. A ativação, inativação e o desbloqueio têm uma operação específica. A exclusão lógica remove a conta da tela, revoga o acesso e desvincula o funcionário. O registro de identidade e sua auditoria ficam preservados.
- O backend serializa alterações de acesso da mesma empresa. A proteção do último administrador considera o estado da conta, o grupo, o convite pendente e a situação do funcionário. O serviço de Funcionários aplica a mesma proteção ao retirar um acesso vinculado.
- Convites têm validade de 48 horas. Links administrativos de redefinição têm validade de 30 minutos. Cada emissão invalida os links anteriores, usa um token aleatório armazenado como hash e limita a emissão por conta. A utilização é única. A redefinição, a inativação e as operações administrativas correspondentes revogam as sessões.
- O e-mail normalizado identifica uma conta globalmente. A autenticação escolhe e-mail antes de login, e um login que identifique contas de empresas diferentes exige entrada por e-mail. Os e-mails de identidades excluídas continuam reservados. O endereço administrativo configurado na plataforma ficou protegido nos fluxos de criação e edição.
- A interface preserva os modais do Design System, mostra erros de campo e usa o diálogo global para inativar, excluir, desvincular e revogar sessões. A preferência de negrito fica no armazenamento local do navegador e aplica os pesos globais aos títulos, controles e conteúdo da tela.

## Banco e integração

| Migração | Alteração |
| --- | --- |
| `V14__ciclo_acesso_usuarios.sql` | Exclusão lógica, convite pendente, marcação dos tokens de convite, unicidade do e-mail normalizado e índices de listagem e auditoria. |
| `V15__preservar_convites_e_vinculos_usuarios.sql` | Identificação dos convites legados e chave estrangeira de funcionário para usuário na mesma empresa. |

O PostgreSQL 15.4 em loopback confirmou `V14` e `V15` nas bases isoladas. A chave estrangeira foi validada, e a consulta de verificação retornou zero vínculos entre empresas. O plano da listagem inicial usou `idx_usuarios_empresa_listagem` em uma consulta de índice. Essa medição foi feita com o volume da homologação.

## Execução e evidências

| Suíte selecionada | Executados | Aprovados | Reprovados | Ignorados |
| --- | ---: | ---: | ---: | ---: |
| Maven, incluindo integração com PostgreSQL e teste explícito de JWT vencido | 77 | 77 | 0 | 0 |
| Angular com Jasmine e Karma no Chromium | 28 | 28 | 0 | 0 |
| Playwright com login real em duas oficinas | 5 | 5 | 0 | 0 |
| Verificação do zoom nativo do Chromium | 1 | 1 | 0 | 0 |
| **Total de verificações distintas** | **111** | **111** | **0** | **0** |

As contagens representam as versões finais dos testes. As reexecuções dos mesmos cenários ficaram nos logs locais. As duas falhas apontadas no interceptor de erro foram tratadas com mensagens dos campos inválidos e identificação diagnóstica sem a causa técnica no toast ou no console.

- [Capturas da listagem, negrito, cadastro e zoom de 200%](evidencias/)
- [Log da regressão Maven](../../backend/target/usuarios-2711-maven-final.log)
- [Log do teste de expiração JWT](../../backend/target/usuarios-2711-jwt.log)
- [Log da verificação dos históricos operacionais](../../backend/target/usuarios-2711-historicos.log)
- [Log da suíte Angular](../../backend/target/usuarios-2711-angular-test-final.log)
- [Log dos fluxos Playwright](../../backend/target/usuarios-2711-playwright-final.log)

Os e-mails foram entregues a um coletor SMTP em loopback. A validação visual foi executada no Chromium em 320, 768 e 1440 px, com navegação por teclado e zoom nativo de 200%. A amostra PostgreSQL foi de homologação local. Os resultados descrevem as suítes, o navegador e as bases usados nesta entrega.

O sistema ficou disponível em [Usuários no ambiente local](http://127.0.0.1:4200/configuracoes/usuarios). O [checkpoint](checkpoint.md) registra os serviços e a configuração privada de acesso.

## Matriz de aceite

| ID | Cenário | Resultado | Evidência |
| --- | --- | --- | --- |
| USR-001 | Acesso autorizado | Aprovado | Login real e abertura da tela no Chromium. |
| USR-002 | Acesso sem permissão | Aprovado | O backend negou a listagem a uma conta autenticada sem a permissão. |
| USR-003 | Cadastro válido | Aprovado | Formulário integrado ao PostgreSQL. |
| USR-004 | Campos obrigatórios | Aprovado | Botão protegido na interface e resposta 422 pela API. |
| USR-005 | E-mail inválido | Aprovado | Mensagem de campo no Chromium e validação Bean Validation. |
| USR-006 | E-mail duplicado | Aprovado | Conflito 409 com variação de caixa e em cadastro concorrente. |
| USR-007 | Edição | Aprovado | Persistência e retorno da versão atualizada. |
| USR-008 | Pesquisa por nome | Aprovado | Consulta paginada real com dados sintéticos. |
| USR-009 | Pesquisa por e-mail | Aprovado | Busca no Chromium e validação de isolamento no backend. |
| USR-010 | Filtros | Aprovado | Filtro de situação no Chromium. |
| USR-011 | Ordenação | Aprovado | Controle de ordenação e desempate pelo ID na paginação. |
| USR-012 | Paginação | Aprovado | 21 contas fictícias divididas em páginas com limite de 20. |
| USR-013 | Vínculo com colaborador | Aprovado | Criação do vínculo e conferência na listagem. |
| USR-014 | Vínculo com cargo | Aprovado | Cargo real do funcionário exibido nos detalhes da conta. |
| USR-015 | Alteração de permissões | Aprovado | Atribuição de grupo e teste de permissões efetivas no RBAC. |
| USR-016 | Escalonamento de privilégios | Aprovado | Delegação acima da autorização recusada. |
| USR-017 | Ativação | Aprovado | Conta reativada e login aceito de novo. |
| USR-018 | Inativação | Aprovado | Confirmação global e encerramento do acesso. |
| USR-019 | Login de conta inativa | Aprovado | A autenticação recusou o login depois da inativação. |
| USR-020 | Exclusão permitida | Aprovado | Exclusão confirmada na interface e retirada da conta da lista. |
| USR-021 | Exclusão com dependências | Aprovado | A conta e sua auditoria persistiram. O funcionário continuou disponível com o mesmo cargo. |
| USR-022 | Último administrador | Aprovado | Duas inativações simultâneas deixaram um administrador com acesso. |
| USR-023 | Convite | Aprovado | Entrega SMTP real em loopback e aceitação pela interface de definição de senha. |
| USR-024 | Reenvio de convite | Aprovado | O novo link chegou e o anterior perdeu validade. |
| USR-025 | Redefinição de senha | Aprovado | Entrega SMTP, nova senha aplicada e sessões anteriores revogadas. |
| USR-026 | Token expirado | Aprovado | O serviço recusou o token de recuperação vencido. |
| USR-027 | Reutilização de token | Aprovado | A segunda tentativa de consumir o convite foi recusada. |
| USR-028 | Sessão expirada | Aprovado | O serviço JWT recusou uma credencial de acesso assinada e expirada. |
| USR-029 | Revogação de sessão | Aprovado | Revogação explícita pela tela e bloqueio da sessão anterior. |
| USR-030 | Consulta entre empresas | Aprovado | Oficinas A e B exibiram os próprios cadastros. |
| USR-031 | Edição entre empresas | Aprovado | Solicitação de edição de outro tenant recusada. |
| USR-032 | Exclusão entre empresas | Aprovado | Solicitação de exclusão de outro tenant recusada. |
| USR-033 | Escopo dos identificadores | Aprovado | Os identificadores de outra oficina ficaram fora de consulta, histórico e opções de edição. |
| USR-034 | Escopo das permissões | Aprovado | O backend recusou grupos de acesso de outra empresa e concessões acima das permissões do operador. |
| USR-035 | Contexto da empresa | Aprovado | A API recusou o contexto empresarial diferente do autenticado. |
| USR-036 | Cadastro simultâneo | Aprovado | Uma operação persistiu e a outra recebeu 409. |
| USR-037 | Duplo clique ao salvar | Aprovado | O Chromium observou uma única requisição de cadastro. |
| USR-038 | Concorrência de atualizações | Aprovado | A API recusou versão desatualizada e preservou a primeira edição. |
| USR-039 | Estado vazio | Aprovado | Renderização e captura após filtrar sem resultados. |
| USR-040 | Estado de carregamento | Aprovado | Indicador exibido enquanto a consulta real aguardava resposta. |
| USR-041 | API indisponível | Aprovado | Falha de transporte induzida no navegador, mensagem específica e nova tentativa. |
| USR-042 | 320 px | Aprovado | Modal com foco, rolagem interna e ações visíveis. |
| USR-043 | 768 px | Aprovado | Modal com foco, rolagem interna e ações visíveis. |
| USR-044 | 1440 px | Aprovado | Modal com foco, rolagem interna e ações visíveis. |
| USR-045 | Modo negrito habilitado | Aprovado | Peso computado e captura da listagem. |
| USR-046 | Modo negrito desabilitado | Aprovado | Alternância pelo menu do usuário e retorno ao peso padrão. |
| USR-047 | Persistência do modo negrito | Aprovado | Preferência preservada após recarregar. |
| USR-048 | Navegação por teclado | Aprovado | Tab, Shift+Tab, Escape e devolução de foco. |
| USR-049 | Zoom de 200% | Aprovado | Zoom nativo confirmado pela API do Chromium e ações do modal dentro da área visível. |
| USR-050 | Auditoria | Aprovado | Histórico consultável e registros de criação, atualização e exclusão. |
| USR-051 | Persistência após recarregar | Aprovado | Dados editados conferidos depois de recarregar a tela. |
| USR-052 | Integridade dos históricos | Aprovado | A exclusão preservou a identidade, a auditoria e o funcionário vinculado. Os registros fictícios de ordem de serviço, venda direta, orçamento, compra e caixa permaneceram íntegros no PostgreSQL. |
| USR-053 | Permissões efetivas | Aprovado | A API aplicou as permissões reais do grupo e recusou acesso sem autorização. |
| USR-054 | Acesso direto aos endpoints | Aprovado | A API validou sessão, permissão e escopo empresarial. |
| USR-055 | Regressão relacionada | Aprovado | Suítes de Usuários, login, JWT, grupos, cargos, funcionários, cabeçalho e interceptação HTTP. |

## Arquivos alterados nesta entrega

- `backend/src/main/java/com/neritech/saas/common/mail/EmailService.java`
- `backend/src/main/java/com/neritech/saas/gestaoUsuarios/controller/UsuarioController.java`
- `backend/src/main/java/com/neritech/saas/gestaoUsuarios/domain/TokenRecuperacaoSenha.java`
- `backend/src/main/java/com/neritech/saas/gestaoUsuarios/domain/Usuario.java`
- `backend/src/main/java/com/neritech/saas/gestaoUsuarios/dto/OpcoesCadastroUsuario.java`
- `backend/src/main/java/com/neritech/saas/gestaoUsuarios/dto/UsuarioRequest.java`
- `backend/src/main/java/com/neritech/saas/gestaoUsuarios/dto/UsuarioResponse.java`
- `backend/src/main/java/com/neritech/saas/gestaoUsuarios/repository/TokenRecuperacaoSenhaRepository.java`
- `backend/src/main/java/com/neritech/saas/gestaoUsuarios/repository/UsuarioRepository.java`
- `backend/src/main/java/com/neritech/saas/gestaoUsuarios/service/AuthService.java`
- `backend/src/main/java/com/neritech/saas/gestaoUsuarios/service/UsuarioService.java`
- `backend/src/main/java/com/neritech/saas/rh/service/FuncionarioService.java`
- `backend/src/main/java/com/neritech/saas/security/CustomUserDetailsService.java`
- `backend/src/main/java/com/neritech/saas/security/JwtAuthenticationFilter.java`
- `backend/src/main/java/com/neritech/saas/trial/service/TrialService.java`
- `backend/src/main/resources/db/migration/V14__ciclo_acesso_usuarios.sql`
- `backend/src/main/resources/db/migration/V15__preservar_convites_e_vinculos_usuarios.sql`
- `backend/src/test/java/com/neritech/saas/gestaoUsuarios/integration/UsuarioFuncaoTenantIntegrationTest.java`
- `backend/src/test/java/com/neritech/saas/gestaoUsuarios/service/AuthServiceTest.java`
- `backend/src/test/java/com/neritech/saas/gestaoUsuarios/service/UsuarioServiceTest.java`
- `backend/src/test/java/com/neritech/saas/security/JwtServiceTest.java`
- `FrontEnd/src/app/core/bootstrap/settings.service.ts`
- `FrontEnd/src/app/core/interceptors/error-interceptor.spec.ts`
- `FrontEnd/src/app/core/interceptors/error-interceptor.ts`
- `FrontEnd/src/app/core/settings.ts`
- `FrontEnd/src/app/routes/configuracoes/permissoes/usuario.models.ts`
- `FrontEnd/src/app/routes/configuracoes/usuario.service.ts`
- `FrontEnd/src/app/routes/configuracoes/usuarios/acesso-usuarios.ts`
- `FrontEnd/src/app/routes/configuracoes/usuarios/usuarios.html`
- `FrontEnd/src/app/routes/configuracoes/usuarios/usuarios.scss`
- `FrontEnd/src/app/routes/configuracoes/usuarios/usuarios.ts`
- `FrontEnd/src/app/routes/sessions/reset-password/reset-password.html`
- `FrontEnd/src/app/routes/sessions/reset-password/reset-password.ts`
- `FrontEnd/src/app/theme/widgets/user-button.html`
- `FrontEnd/src/app/theme/widgets/user-button.ts`
- `FrontEnd/src/styles/_reboot.scss`
- `FrontEnd/tests/usuarios.spec.ts`
- `qa-auditoria-global/usuarios/checkpoint.md`
- `qa-auditoria-global/usuarios/evidencias/`
- `qa-auditoria-global/usuarios/relatorio-final.md`
