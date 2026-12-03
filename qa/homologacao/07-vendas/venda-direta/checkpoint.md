# Homologação — Venda direta

## Identificação e retomada

- Tela: Venda direta, módulo Vendas/PDV; rota de entrada `/pdv`, lançamento `/pdv/venda-balcao`, detalhe `/pdv/detalhe-venda/:id`, indicadores `/pdv/indicadores`.
- Branch: `neritech/master`; SHA base: `4a5a74b9328d7162c4e4ef7d45bec9c8abba09e6`.
- Não havia checkpoint próprio para Venda direta. A matriz `FrontEnd/tests/MATRIZ-COBERTURA.md` listava o alvo sem cenários reais. Esta é a primeira retomada estruturada, não uma homologação iniciada anteriormente.
- Alterações preexistentes em Backoffice, PortalCliente, landing page e capturas de Compras foram identificadas e permanecem fora do escopo e do stage.
- Ambiente DEV validado nesta retomada: PostgreSQL local 16.16 na porta 5434, Flyway em V385, Spring Boot na porta 8084 e Angular na 4200. `/actuator/health` sem prefixo retornou 404 e `/api/actuator/health` sem autenticação retornou 403; por isso a saúde do backend foi confirmada pelas chamadas autenticadas e pela jornada Playwright, sem alegar health check anônimo.

## Escopo e engenharia reversa inicial

- Jornadas no escopo: consultar e filtrar vendas; criar/editar rascunho; carregar produto, cliente, vendedor e forma de pagamento; calcular itens; autorizar com baixa de estoque e título financeiro; cancelar preservando histórico e estornando quando permitido; ver detalhes, comprovantes/relatório e indicadores.
- Frontend atual: `FrontEnd/src/app/routes/pdv`; serviço HTTP compartilhado `OrdemServicoService`; catálogo em `public/data/menu.json`; rotas filhas em `pdv.routes.ts`.
- Backend atual: `OrdemServicoController` e `OrdemServicoService`, com `ordens_servico`, `itens_os_produtos`, movimentos do estoque e títulos de `fin_contas_receber`. O serviço já possui transação na classe. Flyway define `VENDA_PRODUTO` e `situacao_venda`; não foi observada necessidade de migration na leitura inicial.
- Permissões de escrita `PDV_REALIZAR_VENDAS` já protegem as quatro operações do backend. O teste de rotas existente não corresponde às rotas implementadas: presume guards/dados e `loadComponent` que não estão declarados. Leituras reutilizam APIs genéricas com permissão de OS e precisam ser verificadas para usuários com apenas permissões de PDV.
- Lacunas encontradas na leitura inicial e tratadas nesta etapa: ausência de endpoints próprios de leitura/indicadores/detalhe, permissões PDV divergentes do catálogo, listagem sem filtros agregados, detalhe com confirmação nativa e ausência de teste funcional. O estado vazio da listagem ficava fora da área visível em viewports estreitos por causa da largura mínima da tabela; agora permanece visível e foi retestado.
- Fora do escopo: emissão/cancelamento fiscal real e integrações externas fiscais/bancárias; serão mantidos estados verdadeiros e não simulados. A tela poderá indicar ausência de documento fiscal, sem declarar emissão homologada.

## Aplicabilidade do catálogo de 42 seções

40 seções aplicáveis e 2 não aplicáveis; justificativas individuais em `aplicabilidade-42-secoes.csv`. Os critérios escolhidos cobrem produto, dados, permissões, estoque, financeiro, persistência, interface e jornadas diretas. O catálogo não é executado como 42 etapas.

## Matriz de controles

Matriz independente em `matriz-venda-direta.csv`: 8 APROVADOS, 5 PENDENTES, nenhum REPROVADO ou BLOQUEADO e nenhum NÃO APLICÁVEL. Os controles restantes mantêm critérios agrupados que ainda não foram integralmente provados; não há aprovação parcial convertida em integral.

## Próximo passo

## Execução e evidências — 2026-12-03

- Playwright autenticado DEV: 1 cenário aprovado em 1440, 768 e 320 px. Verificados acesso à central, rota de listagem, HTTP 200 da consulta, envio do termo de busca à API, estado vazio dentro do viewport, ausência de overflow horizontal no documento e navegação por teclado em 320 px. A preparação de autenticação real foi aprovada antes desta repetição; a execução final usou a sessão existente para evitar login duplicado.
- Angular Karma: `pdv.routes.spec.ts`, 1 teste aprovado; confirmou as guards e as permissões existentes no catálogo em cada rota.
- PostgreSQL de integração (Testcontainers, PostgreSQL 16.16, Flyway V385): 2 testes focados aprovados. Cobrem filtros por código/cliente/situação/período, paginação, tenant, indicadores com 25 linhas, título financeiro existente/ausente, permissões, cliente/produto/vendedor externos, rascunho com cliente opcional, persistência e recálculo do rascunho, quantidade/preço/desconto e margem protegidos por perfil, estoque insuficiente, autorização, criação de título, cancelamento aberto e autorizado, pagamento parcial bloqueando estorno e idempotência. O teste do ciclo foi reexecutado após ampliar as validações.
- Evidências visuais sanitizadas em `evidencias/`; capturam central e lista sem dados de cliente. Relatórios Playwright, vídeos, traces e armazenamento de sessão permanecem fora do stage.
- Correções no backend: filtros de listagem/indicadores com cast explícito para parâmetros de data nulos (resolvido SQLSTATE 42P18); isolamento por tenant/tipo, resposta de lista com financeiro derivado do título persistido, busca e indicadores agregados; permissões corrigidas para `perm_venda_*` e relatório.
- Correções no frontend: serviços diretos para listar/detalhar/criar/editar/autorizar/cancelar/indicadores; guards alinhadas ao catálogo, lista sem N+1, carregamento real do detalhe/financeiro, validação de item e bloqueio de reenvio; estado vazio móvel visível.

## Próximo checkpoint

Continuar pelos controles pendentes VD08, VD09, VD11, VD12 e VD13. Priorizar estados financeiros na interface, impressão/relatório PDF, mensagens e clique duplicado, acessibilidade do detalhe e jornada Playwright de gravação. A homologação permanece parcial; não declarar 100% enquanto esses critérios aplicáveis estiverem pendentes.
