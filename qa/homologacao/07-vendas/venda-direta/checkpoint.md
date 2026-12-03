# Homologação — Venda direta

## Retomada

- Branch: `neritech/master`.
- Último checkpoint publicado antes desta rodada: `dd717aa1` (`docs(qa): registrar homologacao parcial de venda direta`). Implementação funcional anterior: `2668bd57`.
- A implementação e as evidências publicadas até o início desta rodada estavam em `13a310ac`. Esta retomada preservou alterações locais alheias à tela. Correção de rotas e teste VD13 foram registrados em `33064c05`; este checkpoint, matriz e capturas ficam no commit documental seguinte.
- Skill em uso: `$neritech-auto` v1.3.1; aplicação do fluxo em cinco etapas e consulta seletiva ao catálogo de 42 seções.

## Escopo e aplicabilidade

Rotas cobertas: `/pdv`, `/pdv/listar-vendas`, `/pdv/venda-balcao`, `/pdv/detalhe-venda/:id` e `/pdv/indicadores`. Controles da matriz: 13; 40 critérios do catálogo aplicáveis e 2 não aplicáveis, com justificativas individuais em `aplicabilidade-42-secoes.csv`.

Jornadas abrangidas: pesquisa e paginação; rascunho; cálculo e validação de itens; autorização e baixa de estoque; geração e cancelamento de contas a receber; isolamento por tenant; detalhe; comprovantes/relatório; indicadores; interface responsiva e feedback. Emissão fiscal real e integração bancária permanecem fora do escopo porque a aplicação não as implementa como parte desta tela.

## Estado atual dos controles

**13 APROVADOS; 0 PENDENTES; 0 REPROVADOS; 0 BLOQUEADOS; 0 NÃO APLICÁVEIS na matriz.** Resultado: 100% dos 13 controles aplicáveis aprovados. No catálogo técnico, 40 seções foram consideradas aplicáveis e 2 não aplicáveis, justificadas em `aplicabilidade-42-secoes.csv`.

| Controle | Estado | Resultado desta retomada |
|---|---|---|
| VD01–VD07 | APROVADOS | Navegação, autorização, listagem, rascunho, cálculo, transições, isolamento e indicadores com integração PostgreSQL. Rotas do PDV aceitam `ADMIN` ou a permissão específica, em alinhamento com o menu e as regras do backend; a rota alterada passou no teste focado e no Playwright autenticado. |
| VD08 | APROVADO | Detalhe e título persistidos verificados na API/DB; interface testada para exibição, 403, ausência de título e erro 404 real. A captura de detalhe autorizado usa fixture visual sintética; a busca financeira no navegador foi real e retornou 200 sem título no DEV. |
| VD09 | APROVADO | Comprovantes A4, bobina, termo LGPD e relatório PDF legíveis, com conteúdo validado por extração de texto e autorização/tenant verificados. |
| VD10 | APROVADO | Indicadores agregados e filtros validados em integração PostgreSQL. |
| VD11 | APROVADO | UI bloqueia reenvio e anuncia estados; API mantém transições idempotentes. |
| VD12 | APROVADO | Playwright em 320, 768 e 1440 px; nomes acessíveis dos seletores/campos, navegação por teclado, rolagem horizontal da tabela por teclado e ausência de overflow horizontal do documento. |
| VD13 | APROVADO | Playwright autenticado percorreu criação, edição da quantidade (1→2), autorização, detalhe/financeiro e cancelamento. PostgreSQL DEV confirma venda id 70 de R$ 4,00 `CANCELADA`, título `CANCELADO` e estoque sintético QA em `0,00`. A forma de recebimento permaneceu desabilitada porque não há forma ativa no tenant QA; o backend aceita pagamento nulo e gerou o título padrão sem bloquear a jornada. |

## Ambiente verificado

- Cloud conectada e em execução. PostgreSQL DEV `127.0.0.1:5434`, PostgreSQL 16.16; consulta somente leitura retornou `SELECT 1`, banco `nerisys`, schema `public` e Flyway V385 (histórico consistente).
- Backend DEV em `127.0.0.1:8084`; `/api/actuator/health/readiness` respondeu HTTP 200. O endpoint `/actuator/health` não é o caminho deste ambiente. Frontend Angular em `127.0.0.1:4200` respondeu HTTP 200.
- O script genérico `scripts/dev/start.sh` presume backend na porta 8080; ele não foi usado para reinicializar nem substituir o serviço atual em 8084. Os serviços saudáveis foram reutilizados.
- Após o reinício do ambiente, o processo Angular foi encontrado com `NERITECH_LOCAL_API_URL` terminando em `/api`, embora `proxy.config.js` já preserve esse prefixo. Corrigido somente o processo Angular para usar `http://127.0.0.1:8084`; `/api/usuarios/me` voltou a HTTP 200. PostgreSQL e backend não foram reiniciados nem reconfigurados.
- O controle VD13 criou cinco vendas exclusivamente sintéticas na empresa QA (`ids 66–70`); todas estão em `CANCELADA`. Quatro títulos gerados estão `CANCELADO`; o rascunho id 68 foi cancelado antes de autorização e não gerou título. O produto `QA-AJ-E2E-ESTOQUE` foi restaurado para `0,00`. Não houve cliente real nem integração externa.
- Nenhuma credencial, sessão, token, trace ou relatório bruto foi versionado.

## Execuções e evidências desta rodada

- Playwright autenticado DEV: 4/4 cenários — central/listagem; estado 404 real e formulário vazio; detalhe visual sintético com consulta financeira real; jornada persistida VD13. Regressão direcionada pós-correção: 3/3 cenários de leitura/responsividade em 32,9 s; VD13 passou em 9,6 s. Os cenários visuais sem escrita foram verificados em 1440, 768 e 320 px.
- Angular/Karma: 7/7 testes focados distintos — guardas de rota (1), detalhe (4), formulário/feedback (2). O teste de rotas foi executado novamente após a mudança e passou 1/1; não houve alteração nos outros componentes.
- Backend em PostgreSQL Testcontainers: 3/3 métodos focados — filtros/indicadores, ciclo de rascunho/autorização/estoque/contas/cancelamento e comprovantes/relatório. O teste de ciclo foi reexecutado após adicionar verificações de permissão financeira e tenant.
- Tempos desta retomada: build do Angular após restart 54,9 s; teste Karma de rota 24,7 s (build 20,9 s e execução 0,012 s); VD13 Playwright 9,6 s; regressão Playwright focada 3/3 em 32,9 s. Não foi repetida a suíte Maven porque backend e banco não mudaram; evidência anterior de integração é válida.
- Capturas sanitizadas anteriores permanecem válidas; adicionadas duas capturas da venda real autorizada e cancelada em `evidencias/`. Evidência e consulta SQL confirmam persistência e reversão. Nenhuma captura inclui dados reais de clientes.

## Correções de causa raiz

- A consulta financeira `GET /v1/financeiro/contas-receber` não exigia permissão específica e aceitava `empresaId` arbitrário. Agora exige `ADMIN` ou `perm_contas_receber_visualizar_contas_receber` e vincula a consulta à empresa da sessão. Testes verificam perfil só-PDV e tenant forjado.
- O link de retorno do detalhe era filho de `nt-data-view-state`, que não projeta conteúdo; foi movido para fora do componente para continuar acessível no estado 404.
- Tabelas largas no detalhe agora são regiões acessíveis por teclado, com rótulos; autorização e cancelamento anunciam processamento e bloqueiam reenvio. O cabeçalho móvel do formulário evita quebra vertical do botão de saída.
- O termo LGPD não mostrava o identificador da venda. O template agora imprime a referência existente. O template de relatório usava ordem inválida de bandas Jasper, causando HTTP 500; a ordem foi corrigida.
- As rotas filhas do PDV exigiam só permissões específicas, embora o menu e o backend aceitem `ADMIN`. Administrador QA era redirecionado a 403. Todas as rotas do PDV agora aceitam `ADMIN` ou a permissão específica; o teste de rota e a navegação Playwright autenticada passaram.
- A configuração transitória errada do proxy causava `/api/api/usuarios/me`, falha do perfil e ausência de permissões no shell. Ajustado o processo Angular sem alterar configuração persistente, PostgreSQL ou backend.

## Tentativas com falha e resolução

Durante esta retomada: proxy Angular com prefixo duplicado corrigido; observação financeira passou a capturar respostas desde o início do teste, pois a chamada podia ocorrer antes da seleção visual da aba; seletor de total foi restringido ao rodapé após o valor aparecer também na linha; limpeza do teste passou a aguardar o botão de cancelamento e falhar explicitamente se não confirmar a limpeza. Uma tentativa anterior deixou o rascunho id 68; ele foi cancelado pela UI e verificado no PostgreSQL. Saldo QA voltou a `0,00`. Os relatórios brutos e sessões permanecem fora do Git.

## Parecer e próxima ação

Os 13 controles aplicáveis estão aprovados. Não há trabalho pendente executável nesta retomada. A homologação técnica DEV está integralmente concluída; HML/PRD não foram usados nem homologados. Commit de implementação/teste: `33064c05`. O commit documental com esta atualização será publicado separadamente. Alterações locais não relacionadas em `Backoffice/next-env.d.ts`, artefatos de Compras, `PortalCliente/next-env.d.ts`, `landpage/next-env.d.ts` e `Backoffice/tsconfig.tsbuildinfo` permanecem preservadas e fora do escopo.
