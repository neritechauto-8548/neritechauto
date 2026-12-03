# Homologação — Lançamentos de compras

## Identificação e retomada

- Tela: **Lançamentos de compras**, SaaS `/fornecedor/compras`; API `/api/v1/compras`.
- Branch de trabalho: `neritech/master`; baseline da retomada: `e560eb15`.
- Execução: 2026-12-03. Ambiente exclusivo DEV do Codex Cloud; nenhum teste em HML/PRD.
- Esta trilha foi montada a partir dos testes e evidências já existentes. A regressão da tela não foi reiniciada do zero nem expandida a outros módulos.
- Matriz atual: `matriz-compras.csv`; catálogo de aplicabilidade: `evidencias/aplicabilidade-42-secoes.csv`.

## Escopo

Inclui listagem, filtros, criação, XML de NF-e, itens e tributos, autorização, validações, financeiro, permissões, tenant, persistência e experiência da rota. Fornecedores, insumos e cadastros financeiros entram somente como referências consultadas por esta tela.

Ficam fora os Pedidos de compra (`/fornecedor/pedidos`), marketplace, relatórios de outros módulos e etapas posteriores de estoque/contas a pagar. As 42 seções permanecem como catálogo; cada uma tem aplicabilidade e justificativa próprias no CSV. A seção 35 é aplicável porque Relatórios e Etiquetas acionam impressão nesta rota. Perfil profissional, integrações externas diretas e metas de performance sem SLO aprovado não geram casos artificiais.

## Ambiente DEV confirmado

- PostgreSQL 16.16 em `127.0.0.1:5434/nerisys`; `SELECT 1` aprovado.
- Flyway: 30 migrations aplicadas até V385, sem pendências.
- SaaS: API `:8080`, Angular `:4200`; testes usam o formulário de login real e contas QA autorizadas.
- Os scripts `scripts/dev/test.sh` e `scripts/dev/start.sh` validaram processo, configuração e health antes de iniciar serviços. Não houve recriação do banco nem encerramento de processos não identificados.
- O startup observado levou 83–92 s quando os serviços estavam ausentes. O build de produção Angular final passou em 73,582 s (74,75 s com Yarn).
- A consulta de pós-teste encontrou zero compras, fornecedores ou produtos com prefixo `PW-`. DEV QA tem zero planos de contas ativos que aceitem lançamentos; esse é um bloqueio de homologação financeira, não resíduo de teste.

## Análise e correções

1. Foi identificado isolamento insuficiente: endpoints confiavam no `empresaId` enviado pelo cliente. `TenantAccess.require` foi aplicado à listagem, referências, criação/importação, detalhe, itens, autorização, financeiro e exclusão. `CompraControllerTenantTest` verifica os 11 caminhos com tenant divergente antes de consultar o banco. Teste autenticado também recebe 403.
2. O cadastro aceitava desconto de item acima do valor bruto e persistia valor total zero. A API agora rejeita com HTTP 400 antes de inserir e mantém cabeçalho/itens intactos.
3. Os overlays perdiam a cor herdada pelo portal CDK, causando baixo contraste. As cores foram corrigidas e os diálogos, filtros, seleção de insumo e autorização receberam captura/retorno de foco e fechamento por Escape, cobertos por Axe WCAG 2.1 A/AA e Playwright.
4. O campo de parcelas permitia valores fora dos limites, pois a ligação de duas vias reescrevia o valor depois da normalização. A quantidade e o intervalo agora normalizam diretamente no evento de entrada; parcela negativa não envia POST.
5. A asserção fiscal que comparava a alíquota interestadual com ID de tenant foi corrigida. As fixtures sintéticas são removidas por API autenticada após cada cenário.

## Execuções e resultados observados

- Maven package após a correção de desconto: `BUILD SUCCESS`, 6,284 s; testes foram pulados nessa compilação.
- Maven `CompraControllerTenantTest`: 1/1 aprovado, 3,274 s.
- Playwright da tela antes das últimas correções: 10/10 aprovado, 67,99 s.
- Playwright após as correções funcionais/acessibilidade: 9/10 aprovado, 75 s. A única falha era uma consulta do próprio teste multiempresa que também correspondia ao número da compra válida da fixture. O filtro de teste passou a usar identificador independente; o controle foi repetido isoladamente e passou 2/2 (setup de autenticação + cenário multiempresa), 21 s.
- A primeira retestagem do desconto ocorreu contra o JAR anterior ainda carregado e reproduziu o comportamento antigo (1/4 falha); o JAR foi recompilado, a unidade de tenant passou e a regressão subsequente confirmou o desconto inválido rejeitado. A primeira regressão final ficou em 9/10 porque o filtro do teste multiempresa também encontrava sua própria compra válida; após trocar para um documento de consulta independente, o controle passou 2/2.
- O teste direcionado final de financeiro passou 2/2 (setup real + fluxo), 22 s: quantidade 0/121 normalizada para 1/120, intervalo negativo normalizado para 0, parcela negativa bloqueada sem POST, plano inexistente rejeitado sem criar financeiro e teclado/foco do diálogo de autorização aprovados.
- O limite financeiro exigiu três tentativas: as duas primeiras mostraram que `ngModel` mantinha o valor fora do intervalo; na terceira, o campo passou a normalizar no evento nativo e o fluxo passou 2/2. Esta foi a terceira e última tentativa para essa causa. O build final Angular passou em 73,582 s. Avisos: dados `baseline-browser-mapping` antigos, depreciações Sass e orçamentos em `profile` e telas de clientes, fora do escopo.

Os nove cenários de tela, além do setup de autenticação, passaram entre a regressão de 9/10 e os retestes direcionados dos cenários que falharam ou receberam novas verificações. A única alteração após a regressão, além do filtro de teste corrigido, foi a validação de limite financeiro, aprovada no reteste direcionado. As evidências completas, tentativas e durações ficam em `evidencias/execucao-2026-12-03.json`; relatórios Playwright e imagens geradas permanecem fora do commit.

## Matriz, status e bloqueios

A matriz tem 27 controles independentes: 23 aprovados, 4 bloqueados, nenhum pendente/reprovado e nenhum não aplicável. O percentual aplicável aprovado é 23/27 (85,2%); não é homologação integral.

Bloqueios que exigem provisionamento autorizado no DEV QA:

- `COMP-09` e `COMP-21`: não há plano contábil ativo para concluir geração financeira válida e exclusão com título vinculado. Criar lançamentos financeiros só para homologar seria inseguro sem conta QA válida e sem fluxo de remoção garantido.
- `COMP-11`: não existe usuário de QA com papel/permissões restritos; a credencial disponível é de administrador.
- `COMP-26`: a validação de centro de custo e conta bancária exige passar primeiro pelo plano contábil ativo, inexistente no tenant QA.

`COMP-24` está aprovado: Devolução e Agrupamento ficam desabilitados e identificados como funcionalidades futuras. Não há controle pendente ou reprovado após os retestes; os bloqueios acima impedem 100% dos critérios aplicáveis.

## Git e retomada

- Implementação, testes e evidências: commit local `38c651f7` em `neritech/master`; este checkpoint registra o resultado final e os bloqueios sem reduzir os critérios.
- Imagens regeneradas em `FrontEnd/artifacts`, arquivos `next-env.d.ts`, `Backoffice/tsconfig.tsbuildinfo`, sessões, segredos e relatórios gerados ficaram fora dos commits.
- Próxima retomada: provisionar no DEV QA um plano de contas válido com rota segura de remoção e um usuário restrito autorizado; então retomar `COMP-09`, `COMP-11`, `COMP-21` e `COMP-26` sem repetir os 23 controles aprovados.
- Nenhum reset, limpeza destrutiva ou push forçado foi executado.
