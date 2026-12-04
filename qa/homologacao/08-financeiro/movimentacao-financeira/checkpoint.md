# Homologação — Movimentação financeira

## Retomada

- Tela do menu **Movimentação financeira**: lançamentos bancários.
- Rota: `/financeiro/movimentacao-financeira`.
- Componente: `FrontEnd/src/app/routes/financeiro/movimentacao-bancaria/MovimentacaoBancariaComponent`.
- API principal: `/v1/financeiro/fluxo-caixa`; persistência em `fin_fluxo_caixa`.
- Branch: `neritech/master`; SHA-base desta trilha: `cb159ade`.
- Não havia checkpoint específico desta rota. Os checkpoints de Contas e de Relatórios foram mantidos separados.
- Skill `$neritech-auto` v1.3.1; catálogo aplicável registrado em `aplicabilidade-42-secoes.csv`.
- Há alterações locais preexistentes em Backoffice, PortalCliente, Landing Page e artefatos de Compras. Foram preservadas e não fazem parte desta trilha.

## Escopo

- Incluir: listagem/detalhe de lançamentos bancários, pesquisa, natureza/conta/período, paginação, entradas e saídas manuais, transferências, estorno, comprovantes vinculados, recibo em branco, permissões, tenant, APIs e integridade do banco usados pela rota.
- Dependências diretas: contas bancárias, plano de contas, tipos de documento e funcionários selecionados pela tela; fluxo de caixa e fechamento de caixa.
- A aba **Movimento de caixa** é navegação adjacente. A tela `/financeiro/caixa`, seu fechamento e relatórios não serão homologados como módulos completos nesta trilha.
- Das 42 seções, 41 aplicáveis. A seção 34 (integrações externas) é não aplicável: o fluxo analisado usa apenas serviços internos e PostgreSQL DEV.

## Baseline verificado em 04/12/2026

- Checkout na branch `neritech/master`, em `cb159ade`; sem mudanças locais nos arquivos desta rota.
- PostgreSQL Cloud DEV `127.0.0.1:5434/nerisys`, PostgreSQL 16.16, autenticado; `SELECT 1` aprovado.
- Flyway: 30 migrations aplicadas até V385.
- Portas 8080 e 4200 sem listener durante a análise; backend e Angular serão inicializados pelo script DEV junto à execução dos testes.
- Para a empresa QA 1, as tabelas de contas bancárias, plano de contas, tipos de documento e fluxo de caixa estavam vazias; havia 1 funcionário. Esses dados condicionam a criação/transferência e recibo de duas vias.
- Não foram encontrados testes específicos para esta tela em `FrontEnd/tests` nem testes de `FluxoCaixaService` no backend.

## Engenharia reversa inicial

- A rota e o menu verificam `FIN_VIS_CAIXA`; o `FluxoCaixaController` não tinha autorização de método/classe e escolhia `empresaId` explícito antes da empresa autenticada. Escritas cross-tenant precisam ser comprovadas e protegidas no backend.
- O serviço oferece criação, atualização, exclusão, estorno, listagem e PDFs. A interface não oferece editar nem excluir; `iniciarEdicao()` está sem chamada no template. O botão `Colunas` está permanentemente desabilitado.
- Falhas ao carregar listas auxiliares são ignoradas. A tela cria `MessageService` e `<p-toast>` local apesar do toast global da aplicação.
- A criação valida os campos obrigatórios e transferência entre contas distintas no frontend. A request/API não tinha limites explícitos positivos para valor nem não-negativos para tarifa; verificar e corrigir na causa raiz.
- A transferência cria dois movimentos. O estorno percorre as duas pernas pelo identificador comum. Atualização e exclusão individuais de uma transferência precisam preservar esse vínculo.
- Campos de recibo em branco aceitam dados pessoais opcionais. Limites, PDF, preview/download e isolamento ainda não foram executados.

## Estado da matriz

- 16 controles funcionais, todos `PENDENTE` no início da execução; a matriz contém critério e resultado esperado por controle.
- Nenhuma aprovação é declarada antes de evidência.

## Próxima etapa

1. Proteger o controller por `FIN_VIS_CAIXA` e derivar empresa da sessão; validar valores, tarifas, fechamento e operações pareadas.
2. Corrigir ações sem destino, feedback das listas auxiliares, toast global e labels acessíveis sem ampliar para `/financeiro/caixa`.
3. Criar testes direcionados de serviço/API e uma jornada Playwright com login real e fixtures sintéticas DEV removíveis.
4. Validar persistência, isolamento, transferências, estorno e PDFs; limpar fixtures e atualizar controles/evidências.

## Git

- Nenhuma alteração da tela foi feita ainda nesta trilha.
- Não publicar nem incluir arquivos de sessão, credenciais ou artefatos gerados.

