# Homologação — Venda direta

## Retomada

- Branch: `neritech/master`.
- Último checkpoint publicado antes desta rodada: `dd717aa1` (`docs(qa): registrar homologacao parcial de venda direta`). Implementação funcional anterior: `2668bd57`.
- Esta rodada continuou do estado publicado e preservou alterações locais alheias à tela. O checkpoint, matriz, capturas e correções desta rodada ainda precisam ser incluídos no commit incremental.
- Skill em uso: `$neritech-auto` v1.3.1; aplicação do fluxo em cinco etapas e consulta seletiva ao catálogo de 42 seções.

## Escopo e aplicabilidade

Rotas cobertas: `/pdv`, `/pdv/listar-vendas`, `/pdv/venda-balcao`, `/pdv/detalhe-venda/:id` e `/pdv/indicadores`. Controles da matriz: 13; 40 critérios do catálogo aplicáveis e 2 não aplicáveis, com justificativas individuais em `aplicabilidade-42-secoes.csv`.

Jornadas abrangidas: pesquisa e paginação; rascunho; cálculo e validação de itens; autorização e baixa de estoque; geração e cancelamento de contas a receber; isolamento por tenant; detalhe; comprovantes/relatório; indicadores; interface responsiva e feedback. Emissão fiscal real e integração bancária permanecem fora do escopo porque a aplicação não as implementa como parte desta tela.

## Estado atual dos controles

**12 APROVADOS; 1 PENDENTE; nenhum REPROVADO ou BLOQUEADO.** O único pendente é VD13, jornada de escrita completa pela UI autenticada em DEV. O ciclo equivalente de API/DB está aprovado por integração isolada, mas não há fixture descartável com saldo e forma de pagamento ativa no tenant QA. Nenhuma venda foi inserida no DEV compartilhado. A homologação permanece parcial.

| Controle | Estado | Resultado desta retomada |
|---|---|---|
| VD01–VD07 | APROVADOS | Navegação, autorização, listagem, rascunho, cálculo, transições, isolamento e indicadores com integração PostgreSQL; ciclo de autorização/cancelamento reexecutado após novas verificações financeiras. |
| VD08 | APROVADO | Detalhe e título persistidos verificados na API/DB; interface testada para exibição, 403, ausência de título e erro 404 real. A captura de detalhe autorizado usa fixture visual sintética; a busca financeira no navegador foi real e retornou 200 sem título no DEV. |
| VD09 | APROVADO | Comprovantes A4, bobina, termo LGPD e relatório PDF legíveis, com conteúdo validado por extração de texto e autorização/tenant verificados. |
| VD10 | APROVADO | Indicadores agregados e filtros validados em integração PostgreSQL. |
| VD11 | APROVADO | UI bloqueia reenvio e anuncia estados; API mantém transições idempotentes. |
| VD12 | APROVADO | Playwright em 320, 768 e 1440 px; nomes acessíveis dos seletores/campos, navegação por teclado, rolagem horizontal da tabela por teclado e ausência de overflow horizontal do documento. |
| VD13 | PENDENTE | Falta executar criar/editar/autorizar/detalhar/cancelar inteiramente pela UI autenticada contra dados QA de DEV. O tenant consultado possui 1 produto ativo, nenhum saldo positivo, nenhuma forma de pagamento ativa e nenhuma venda direta. |

## Ambiente verificado

- Cloud conectada e em execução. PostgreSQL DEV `127.0.0.1:5434`, PostgreSQL 16.16; consulta somente leitura retornou `SELECT 1`, banco `nerisys`, schema `public` e Flyway V385 (histórico consistente).
- Backend DEV em `127.0.0.1:8084`; `/api/actuator/health/readiness` respondeu HTTP 200. O endpoint `/actuator/health` não é o caminho deste ambiente. Frontend Angular em `127.0.0.1:4200` respondeu HTTP 200.
- O script genérico `scripts/dev/start.sh` presume backend na porta 8080; ele não foi usado para reinicializar nem substituir o serviço atual em 8084. Os serviços saudáveis foram reutilizados.
- Não foram criadas, alteradas ou removidas vendas, estoque, pagamentos ou dados de clientes no PostgreSQL DEV. As escritas de integração ocorreram no PostgreSQL efêmero de Testcontainers.
- Nenhuma credencial, sessão, token, trace ou relatório bruto foi versionado.

## Execuções e evidências desta rodada

- Playwright autenticado DEV: 3/3 cenários — listagem/filtro; estado 404 real e formulário vazio; detalhe visual autorizado/financeiro com fixture explicitamente sintética e consulta financeira real. As rotas visuais foram verificadas em 1440, 768 e 320 px.
- Angular/Karma: 7/7 testes focados — guards de rotas (1), detalhe (4) e formulário/feedback (2).
- Backend em PostgreSQL Testcontainers: 3/3 métodos focados — filtros/indicadores, ciclo de rascunho/autorização/estoque/contas/cancelamento e comprovantes/relatório. O teste de ciclo foi reexecutado após adicionar verificações de permissão financeira e tenant.
- Tempos observados nas execuções focadas: Playwright cerca de 12–26 s por cenário; Karma cerca de 16–26 s por conjunto; integrações Maven cerca de 39–40 s por método de execução com inicialização de container. A regressão completa não foi repetida sem alteração que a justificasse.
- Capturas sanitizadas atualizadas em `evidencias/`; 9 capturas novas para detalhe indisponível, formulário vazio e detalhe visual sintético nos três viewports. As capturas não contêm dados reais de clientes.

## Correções de causa raiz

- A consulta financeira `GET /v1/financeiro/contas-receber` não exigia permissão específica e aceitava `empresaId` arbitrário. Agora exige `ADMIN` ou `perm_contas_receber_visualizar_contas_receber` e vincula a consulta à empresa da sessão. Testes verificam perfil só-PDV e tenant forjado.
- O link de retorno do detalhe era filho de `nt-data-view-state`, que não projeta conteúdo; foi movido para fora do componente para continuar acessível no estado 404.
- Tabelas largas no detalhe agora são regiões acessíveis por teclado, com rótulos; autorização e cancelamento anunciam processamento e bloqueiam reenvio. O cabeçalho móvel do formulário evita quebra vertical do botão de saída.
- O termo LGPD não mostrava o identificador da venda. O template agora imprime a referência existente. O template de relatório usava ordem inválida de bandas Jasper, causando HTTP 500; a ordem foi corrigida.

## Tentativas com falha e resolução

Falhas transitórias encontradas durante a execução foram corrigidas e as verificações finais passaram: ID fora do limite seguro de JavaScript no Playwright; link de retorno ausente; compilação de teste Angular com tipos estritos; seletor Playwright ambíguo; expectativa incorreta do envelope JSON; tentativa Karma sem `CHROME_BIN`; falta do ffmpeg empacotado no primeiro início Playwright (reexecutado com vídeo desativado apenas na execução); formatação de moeda no PDF; ausência de referência no termo LGPD; e ordem de bandas inválida no Jasper. Não há falha aplicável conhecida sem tratamento nesta rodada. Os relatórios brutos foram mantidos fora do Git por poderem conter dados de sessão.

## Próxima retomada

Executar VD13 quando existir fixture QA isolada e descartável com produto em estoque e forma de pagamento ativa no tenant DEV. A jornada deve criar/editar, autorizar, confirmar estoque/título, abrir detalhe e cancelar conforme as regras, sem usar dados de clientes reais. Não repetir os 12 controles aprovados sem alteração de código ou ambiente que invalide suas evidências.
