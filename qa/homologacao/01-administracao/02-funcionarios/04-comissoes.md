# Comissões

- A navegação de Funcionários leva a `/financeiro/comissoes`. O Financeiro mantém registros de apuração, aprovação, quitação com conta a pagar opcional e estorno. Os relatórios leem a apuração financeira.
- As APIs de regras individuais e comissões de RH passaram a exigir autorização explícita e contexto de empresa autenticado. Funcionário e setor precisam pertencer à sessão. Uma regra inativa gravada pela API deixa as demais vigências intactas.
- O cadastro de regra percentual valida precisão e faixa. Edição genérica de comissão de RH exige estado pendente. Pagamentos seguem o fluxo do Financeiro.
- `FuncionarioTenantIntegrationTest` exercitou acesso à regra com perfis e empresas distintos, percentual inválido e confirmação de persistência. `ComissaoQuitacaoTenantIntegrationTest` aprovou quatro casos do fluxo financeiro.
- Permanecem pendentes a regra de valor fixo, prioridade entre funcionário e cargo, configuração do evento gerador, cálculo automático com múltiplos executantes, cancelamento pela origem e validação de relatórios.
