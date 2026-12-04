# Homologação — Movimentação financeira

## Retomada

- Tela do menu **Movimentação financeira**: lançamentos bancários.
- Rota: `/financeiro/movimentacao-financeira`.
- Componente: `FrontEnd/src/app/routes/financeiro/movimentacao-bancaria/MovimentacaoBancariaComponent`.
- API principal: `/v1/financeiro/fluxo-caixa`; persistência em `fin_fluxo_caixa`.
- Branch: `neritech/master`; SHA-base desta trilha: `cb159ade`.
- Este checkpoint registra a trilha específica desta rota. Os checkpoints de Contas e de Relatórios permanecem separados.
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

## Status da homologação — 04/12/2026

- Matriz: **16/16 controles aplicáveis aprovados**. Catálogo: 41 das 42 seções aplicáveis; seção 34 não aplicável e justificada.
- Backend direcionado: quatro relatórios de teste somam **56 casos aprovados, 0 falhas, 0 erros, 0 ignorados**. `FluxoCaixaServiceTest` passou 22/22 após cobrir bloqueios de conciliação/título/estorno e referências tenant-scoped; `ReciboMovimentacaoServiceTest` passou 6/6 com dois casos adicionais de isolamento.
- Playwright DEV: **5/5 aprovados, 0 falhos, 0 ignorados, 0 instáveis**, incluindo login real, 4 jornadas da tela; duração da suíte 59 s. Inicialização e health checks levaram 89 s; `test.sh` completo 148 s.
- PostgreSQL DEV `127.0.0.1:5434/nerisys`: PostgreSQL 16.16, `SELECT 1` autenticado, 30 migrations Flyway até V385, sem pendências.
- Após a limpeza Playwright, consulta DEV encontrou **0** movimentos, contas bancárias, planos de contas e tipos de documento com prefixo `QA-MF`.
- Evidências, classes de teste e medidas de duração estão em `evidencias/resultado.md`; resultados por controle estão na matriz CSV.

## Implementação validada

- Controller deriva tenant da sessão, valida permissões por operação e rejeita empresa explícita divergente; DTO de opções expõe somente campos necessários.
- Serviço valida valores, tarifas, referências e período fechado; mantém transferência/estorno pareados e impede edição ou exclusão unilateral.
- Recibos validam CPF/CNPJ e restringem funcionário à empresa; recibo em branco mapeia os campos sem gravar movimento financeiro.
- Frontend consome envelopes da API, usa permissão de catálogo correta, permite criar/editar/estornar conforme elegibilidade, informa erros/retry, valida transferências, e gera recibos com preview/download e limpeza.
- Testes direcionados cobrem autorização/tenant, filtros e paginação, validação de DTO, fechamento, transferências e estornos, limites dos recibos, fluxos Playwright e persistência/limpeza.

## Execução e limitações

- Uma execução integral sem `--start` falhou quando o processo Angular foi encerrado entre chamadas do executor (`ERR_CONNECTION_REFUSED`); não foi registrada como aprovação. A execução final iniciou serviços e Playwright no mesmo `scripts/dev/test.sh --start` e passou integralmente.
- Os testes adicionais inicialmente apontaram configuração de matcher varargs e stubs Mockito não utilizados. Após corrigir o teste, `ReciboMovimentacaoServiceTest` passou 6/6 e `FluxoCaixaServiceTest` passou 22/22.
- Nenhum ambiente HML ou PRD foi acessado. Nenhuma credencial, sessão, trace ou screenshot foi incluída nas evidências versionadas.
- Sem pendências ou bloqueios aplicáveis após esta rodada.

## Git

- Branch de trabalho: `neritech/master`.
- O kickoff desta trilha está no commit `542e390d`; implementação, testes, matriz e evidências desta homologação foram registrados no commit `09796979`.
- O avanço remoto `66acd09d` foi integrado por merge sem sobrescrever alterações da branch; não será feito push forçado.
- Alterações locais preexistentes em Backoffice, PortalCliente, Landing Page e artefatos de Compras foram preservadas fora do escopo e não serão incluídas.
- Arquivos de sessão, credenciais e artefatos gerados permanecem fora do commit.

