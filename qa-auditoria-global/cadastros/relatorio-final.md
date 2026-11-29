# Homologação local de Cadastros da NERITECH AUTO

Executada em 27 e 28 de novembro de 2026, na branch `neritech/master`. O escopo é **Administração → Recursos e parceiros → Cadastros**, com três abas, cinco cadastros e duas operações comerciais adicionais. O menu de parceiros mantém suas telas próprias. A homologação usa as duas oficinas fictícias do PostgreSQL 15.4 em loopback.

**Cobertura comprovada de 81,6%.** As três abas foram navegadas, e os cinco cadastros tiveram seus fluxos principais executados. Dos 310 cruzamentos aplicáveis da matriz, 253 foram aprovados e 57 seguem pendentes. Outros 40 cruzamentos foram classificados como não aplicáveis com justificativa na matriz. Os cinco cadastros têm pendências de homologação integral.

## Resultado por cadastro

| Cadastro | CRUD | Regras de negócio | Segurança | Interface | Testes | Status |
| --- | --- | --- | --- | --- | --- | --- |
| Áreas | Criação, consulta, edição e exclusão sem vínculos | Limite e unicidade de descrição. Área inativa não recebe novos serviços. | Consulta, edição e remoção entre oficinas recusadas. | Aba, drawer, confirmação, pesquisa e paginação. | Maven, contrato HTTP e Chromium. | Cobertura parcial da matriz. |
| Subáreas | Inclusão e edição no drawer da área. Remoção lógica e reativação. | Unicidade por área. Inativação mantém vínculos antigos. | Identidade e versão conferidas junto da área. Subárea de outra oficina recusada. | Campos, situação e relacionamento com o formulário de serviço. | Maven, contrato HTTP e Chromium. | Cobertura parcial da matriz. |
| Serviços | Criação, consulta, edição, modo inativo e exclusão segura | Área e subárea, tempo em horas, preço, custo e comissão. Validação dos campos e das versões. | Consulta, edição e exclusão entre oficinas recusadas. Permissões de inclusão, alteração e exclusão são verificadas por ação. | Tela de detalhes, filtros, preços e operações comerciais. | Maven, Karma, contrato HTTP e Chromium. | Cobertura parcial da matriz. |
| Aplicações de serviço | Inclusão, consulta, edição do tempo e exclusão do vínculo | Um modelo por serviço e empresa. O tempo do modelo alimenta o item de uma nova OS. | Modelo de outra oficina e leitura, edição ou remoção de vínculo externo recusados. | Aba Aplicações no detalhe, montadora, modelo dependente e confirmação. | Maven, contrato HTTP e Chromium. | Cobertura parcial da matriz. |
| Acessórios | Cadastro, consulta, edição, exclusão e estado vazio | Descrição única por oficina, inclusive inativos. Checklist considera situação, seleção padrão e comentário. | Isolamento na lista, no detalhe e nas escritas. Inclusão concorrente resultou em uma única gravação. | Listagem, drawer, negrito e recuperação de erro. | Maven, Karma, contrato HTTP e Chromium. | Cobertura parcial da matriz. |

## Correções

- **Frontend.** Rota e menu usam permissões do catálogo. Listagens consultam páginas do servidor, preservam filtros em rascunho e exibem carregamento, vazio ou erro recuperável. Drawers, modais e confirmações usam o overlay global. Ajustei foco de teclado, largura móvel, negrito, cadastro de subáreas e seleção dependente. A exportação de Áreas e Serviços usa os filtros vigentes e protege a abertura de células em planilhas. A seleção e a ordem das colunas são preferências locais do navegador.
- **Backend.** O catálogo passou a conferir versões na edição, normalizar entradas, validar vínculos antes de gravar e limitar a leitura à oficina autenticada. A importação passou a persistir subárea e a exigir configuração para criar classificações. Alterar o preço de um serviço existente exige edição. O lote verifica todas as empresas antes de gravar. A conferência de veículo lê os acessórios ativos da própria oficina. O item de OS usa o tempo do modelo quando a inclusão não traz uma duração explícita e mantém o tempo geral do serviço como referência subsidiária.
- **PostgreSQL.** A migração Flyway `V16__integridade_catalogo_recursos.sql` adiciona índices de unicidade normalizada, FKs compostas para preservar os vínculos da empresa, a coluna `servicos.subarea_id` e a versão da aplicação. A pré-verificação do banco principal de desenvolvimento foi somente leitura. A V16 foi aplicada e validada nos bancos locais isolados.
- **Auditoria.** As escritas do catálogo registram as operações em `logs_alteracoes`. A integração verificou a gravação de auditoria de serviço. O unitário confirmou a auditoria da remoção de acessório. A cobertura individual está na matriz.

## Testes e evidências

| Execução | Medição | Registro |
| --- | --- | --- |
| Maven e PostgreSQL | 29 de 29 aprovados. Áreas, catálogo, JWT e nove testes de OS. | `backend/target/cadastros-integracao-regressao.log` |
| Angular e Karma | 11 de 11 aprovados no recorte de Cadastros. | `backend/target/cadastros-angular-final.log` |
| Contrato HTTP | 84 de 84 aprovados com as oficinas A e B. Inclui concorrência nos cinco cadastros e as três modalidades de preço em lote. | `evidencias/contratos-http.json` |
| Chromium | Oito jornadas distintas aprovadas nas rodadas consolidadas. Incluem CRUD, operações comerciais, veículo, teste visual, filtros e preferência de colunas. | `backend/target/cadastros-playwright-entrega.log`, `cadastros-playwright-complementar.log`, `cadastros-playwright-visual.log` e `cadastros-playwright-opcoes.log` |
| Zoom nativo e exportação | 200% confirmado pela API de zoom do Chromium nas três abas e em Aplicações. O CSV baixado em Serviços foi comparado com o filtro. | `backend/target/cadastros-zoom-final.log` e `evidencias/` |
| PostgreSQL | Pesquisa e paginação avaliadas com cerca de 1.500 registros por catálogo. As consultas de página e contagem da amostra ficaram entre 2,450 e 48,297 ms. | `evidencias/desempenho-postgresql.txt` |

O Chromium foi executado em 320, 768 e 1440 px. As capturas incluem comparação de peso de fonte, confirmação, estado vazio, erro de conexão e a aplicação por modelo. A tabela de Serviços usa rolagem horizontal em telas estreitas. As tabelas de Áreas e Acessórios foram ajustadas para manter as ações disponíveis a 320 px. Após o ajuste final, o Chromium mediu 12 px de margem à direita do botão de cadastro nas três abas a 320 px.

A primeira regressão mais ampla encontrou falhas em `ProdutoTenantIntegrationTest` (fixture recebe HTTP 402 por assinatura ausente), `GrupoPecaTenantIntegrationTest` (fixture sem `MockMvc`) e no teste de ordem do menu de prévia, cuja expectativa inclui Gestão de pessoas. Esses três pontos dizem respeito a outros fluxos e ficaram registrados no resultado amplo. Os logs correspondentes são `cadastros-integracao.log` e `cadastros-angular-test.log`.

A revisão defensiva verificou vinculação à empresa em consultas e escritas, campos permitidos no DTO, parâmetros associados na camada JDBC e restrições de integridade. A matriz registra as permissões que foram exercitadas com usuário sem o direito necessário e as que ainda exigem caso específico. A validação de JWT expirado foi aprovada no teste unitário. A experiência de expiração em cada formulário permanece pendente.

## Pendências de homologação

- Completar as combinações de permissões de leitura, criação, edição e remoção por perfil. O isolamento das oficinas foi exercitado com os dois administradores locais.
- Verificar cancelamentos e duplo clique por formulário, sessão expirada na interface, falha controlada durante a gravação e as transições de carregamento ou erro nas abas restantes.
- Ampliar a auditoria para as operações ainda pendentes por cadastro, validar geração de CSV com volume acima de uma página e medir memória no navegador.
- Revisar as regressões iniciais fora do recorte antes de usar uma suíte global como critério de liberação.

## Arquivos e execução

- `FrontEnd/public/data/menu.json` e `FrontEnd/src/app/routes/produtos-servicos/produtos-servicos.routes.ts`.
- `FrontEnd/src/app/routes/produtos-servicos/servicos/recursos*` e `FrontEnd/src/app/routes/veiculo/cadastro-veiculo/cadastro-veiculo.{ts,html,scss}`.
- `backend/src/main/java/com/neritech/saas/produtoServico/{controller/RecursosReferenciaController.java,domain/Servico.java,service/ServicoService.java,repository/ServicoRepository.java}` e `ordemservico/service/ItemOSServicoService.java`.
- `backend/src/main/resources/db/migration/V16__integridade_catalogo_recursos.sql`.
- `backend/src/test/java/com/neritech/saas/empresa/AreaTenantIntegrationTest.java`, os testes de `RecursosReferenciaController` e `RecursosReferenciaIntegracao`, `FrontEnd/tests/cadastros-recursos.spec.ts` e `contratos-locais.mjs`.

A aplicação de homologação fica em [Cadastros local](http://127.0.0.1:4200/produtos-servicos/recursos). O backend usa `127.0.0.1:8080/api`. A execução com credenciais locais usa `PLAYWRIGHT_CADASTROS_EMPRESA`, `PLAYWRIGHT_CADASTROS_MONTADORA` e `PLAYWRIGHT_CADASTROS_MODELO` para indicar a empresa e o catálogo de teste. O contrato HTTP usa `CAD_QA_EMAIL_A`, `CAD_QA_SENHA_A`, `CAD_QA_EMAIL_B` e `CAD_QA_SENHA_B`.

[Inventário e checkpoint](checkpoint.md) · [Matriz por cadastro](matriz-cadastros.md) · [Capturas do Chromium](evidencias/)
