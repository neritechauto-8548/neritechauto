# Integrações

| Dependência | Vínculo encontrado | Entrada no código ou armazenamento |
|---|---|---|
| Empresa e permissões | Escopo de APIs e relacionamentos, grupos de usuários, assinatura da instância e auditoria | `TenantAccess`, `JwtAuthenticationFilter`, `logs_alteracoes` |
| Usuários | Relação opcional e exclusiva com funcionário. Situação do funcionário vinculado é verificada em login e JWT | `UsuarioService`, `CustomUserDetailsService`, `sessoes_usuario`, V8 |
| Agenda | Mecânico preferido/alocado, disponibilidade e bloqueios de agenda | `AgendamentoService`, `agd_agendamentos`, `agd_disponibilidade_agenda`, `agd_bloqueios_agenda` |
| Oficina e Pátio | Responsável pela ordem, executante dos serviços, orçamentista, atividades e apontamentos | `OrdemServicoService`, `ItemOSServicoService`, `PatioAtividadeService`, `PatioTimerService` |
| Estoque e Compras | Movimentação com origem/destino e saldo por produto. O catálogo de EPIs ainda precisa de vínculo ao produto para movimentar estoque | `MovimentacaoEstoqueService`, `estoques`, `rh_epis`, `rh_epi_entregas` |
| Financeiro | Aprovação, quitação, conta a pagar e estorno | `ComissaoFuncionarioService`, `ContasPagarService`, `fin_comissoes_funcionarios`, `fin_comissao_conta_pagar` |
| Relatórios | Funcionários, comissões, vendas, pátio, ordens e produtividade | Controllers de `relatorios` e `JasperRelatorioService` |
| Garantia e entrega de materiais | Responsável por resolução/reclamação e consulta do consultor da OS | `ResolucaoGarantiaService`, `ReclamacaoGarantiaService`, `EntregaMateriaisService` |

As jornadas completas de cadastro e operação, EPIs, geração de comissão, cancelamento/estorno, desligamento e isolamento no navegador permanecem na matriz até existir evidência de ponta a ponta.

## Funcionários em 26/11/2026

- **I05**. O desligamento formal pela API bloqueou o acesso e preservou o vínculo do usuário. Foram conferidos a data de desligamento e o registro de auditoria. O tratamento de EPIs pendentes e as referências em Agenda, Oficina e Pátio seguem em aberto.
- **I06**. No Chromium, duas sessões autenticadas de empresas distintas acessaram a listagem. A empresa A obteve lista vazia na pesquisa pelo funcionário de B e recebeu HTTP 404 ao abrir seu detalhe. A empresa B encontrou e abriu o próprio cadastro.
- **I07**. Em Funcionários, o Chromium testou o drawer em 320, 768 e 1440 px, foco dentro do painel, Tab, Shift+Tab, Escape e visibilidade da ação de cadastro. O recorte das demais telas do módulo segue para validação.
