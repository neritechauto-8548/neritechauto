# Homologação — Entregas e devoluções

## Identificação e retomada

- Tela: **Entregas e devoluções de materiais**, SaaS `/produtos-servicos/entregas-devolucoes` e `/produtos-servicos/entregas-devolucoes/:id`; API `/api/v1/entregas-materiais`.
- Branch: `neritech/master`; SHA base: `ecff31be`.
- Início da retomada: 03/12/2026; ambiente autorizado: DEV do Codex Cloud.
- Não havia checkpoint ou matriz próprios desta tela. Esta trilha começa após conferir o código e a matriz existente; não reinicia homologações anteriores.
- Alterações locais preexistentes e fora do escopo foram preservadas: arquivos `next-env.d.ts` dos outros frontends, `Backoffice/tsconfig.tsbuildinfo` e imagens de Compras.
- Método: cinco etapas da skill v1.3.1. Aplicabilidade das 42 seções registrada em `aplicabilidade-42-secoes.csv`; controles independentes em `matriz-entregas-devolucoes.csv`.

## Escopo confirmado

Inclui autenticação e permissão da rota/API; opções de empresa e colaboradores; listagem, pesquisa, colunas e detalhe; entrega de peças/insumos vinculados à O.S.; entrega avulsa de insumos; validação de quantidade e estoque; devoluções parciais calculadas pelo histórico; lançamentos de estoque; isolamento por empresa; geração, visualização, impressão e download do PDF; responsividade e acessibilidade da própria tela.

O fluxo termina no registro da movimentação e no saldo do estoque. O ciclo completo de O.S., compras, fiscal, financeiro, portal, Backoffice, EPI/RH e relatório de estoque fica fora, exceto quando uma referência direta for necessária para criar ou validar uma movimentação. A tela não oferece edição ou exclusão de registros históricos; testar essas operações como CRUD seria inaplicável.

## Estado inicial do DEV

- Cloud conectado; variáveis obrigatórias DEV disponíveis.
- `bash scripts/dev/health.sh --codex-cloud --saas-only`: PostgreSQL 16.16, `127.0.0.1:5434/nerisys`, `SELECT 1` e histórico Flyway íntegro: 30 migrations, versão V385. O primeiro health falhou apenas porque backend e Angular estavam parados.
- `bash scripts/dev/start.sh --codex-cloud --saas-only`: terminou com sucesso após 92 s, inicializou/reutilizou PostgreSQL, validou Flyway e levantou backend :8080 (33 s) e Angular :4200 (59 s).
- O health executado em outra chamada já não alcançou o backend: o executor encerrou os processos filhos em background ao terminar o comando. Diagnóstico pendente: manter os serviços em sessão persistente do executor e repetir health antes de Playwright.
- Nenhuma migration pendente; não foi recriado banco ou volume. Nenhum valor de credencial foi exibido.

## Engenharia reversa inicial

- Angular standalone: `FrontEnd/src/app/routes/produtos-servicos/entregas-devolucoes/` (componente, HTML, SCSS e service); rotas definidas em `produtos-servicos.routes.ts`.
- Backend: `EntregaMateriaisController` e `EntregaMateriaisService`; API autenticada em `/v1/entregas-materiais`.
- Persistência em PostgreSQL: `entregas_materiais`, `itens_entregas_materiais`, `estoques` e `movimentacoes_estoque`; referências diretas a `produtos`, `ordens_servico`, `itens_os_produtos`, `usuarios` e veículo/cliente para exibição.
- Operações: GET opções, listagem, empresa, O.S., catálogo e devoluções pendentes; GET detalhe e PDF; POST de entrega/devolução. Sem PUT/DELETE da operação.
- Controller e consultas escopam a empresa autenticada. A criação é transacional; estoque usa lock pessimista; devoluções vinculam ao item da entrega de origem.
- Não foram encontrados testes próprios desta tela em `FrontEnd/tests` ou testes Java do serviço. Regressões de módulos vizinhos não serão repetidas sem alteração direta.

## Achados para reproduzir e decidir

1. A interface permite entrega avulsa apenas de insumos, mas o serviço não verifica `tipo_produto` ao receber POST sem item da O.S.; testar tentativa direta com peça.
2. O serviço verifica o saldo solicitado da O.S. antes de bloquear a linha `itens_os_produtos`; duas entregas concorrentes podem ler o mesmo saldo. Reproduzir/cobrir e, se confirmado, bloquear a linha antes do cálculo.
3. A coluna `quantidade` é `numeric(10,2)` e a tela apresenta duas casas decimais; confirmar que valores com mais precisão não são arredondados silenciosamente pelo banco.
4. Data futura é aceita pelo backend apesar de a operação registrar uma movimentação realizada; verificar critério de negócio e corrigir se o cenário confirmar inconsistência.
5. A linha da listagem responde a Enter, mas não tem ação explícita por botão/semântica; verificar navegação por teclado e acessibilidade automatizada.

Esses são achados de revisão estática, ainda não defeitos reproduzidos.

## Estado da matriz e próximo passo

- Controles registrados: 19, inicialmente `PENDENTE`.
- Aprovação inicial: 0/19; nenhum teste ou resultado foi presumido.
- Próximo passo: resolver a persistência do executor DEV, revisar os contratos de criação de fixtures e executar smoke Playwright autenticado e controles negativos API. Depois, corrigir causas reproduzidas e executar os fluxos integrados de entrega/devolução.
- Evidências executadas devem apontar para comandos/resultados e capturas produzidas; arquivos de sessão, tokens e credenciais permanecem fora do Git.
