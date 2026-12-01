# Matriz de homologação — Gerenciar clientes

**Data:** 01/12/2026
**Branch:** `neritech/master`
**Base desta rodada:** `5578614b`
**Resultado:** **PARCIALMENTE HOMOLOGADO**
**Parecer:** **NO-GO para declarar homologação integral ou avançar como requisito concluído.**

## Escopo e cobertura mensurável

O inventário versionado contém **218 controles de interface** em [inventario-controles-retomada.csv](inventario-controles-retomada.csv). Após a rodada local, **34/218 (15,6%)** têm pelo menos um cenário automatizado executado; **1 controle** foi verificado somente pelo contrato da API e continua parcial; **183** permanecem sem evidência suficiente de execução. Esse percentual mede controles exercitados, não cobertura de código nem conclusão integral das regras.

Foram executados **10 cenários Playwright de produto**, além do setup de autenticação (11 testes reportados), **21 testes unitários Angular** do módulo de clientes e **44 testes Java** focados em clientes, veículos, ordens de serviço e relatórios. Resultado: **76 aprovados, 0 falhos, 0 ignorados** nessas três rodadas finais.

## Rastreamento dos fluxos executados

| ID / controle | Regra e cenário | Frontend | API / serviço backend | Persistência | Permissão e dependências | Positivo / negativo / exceção | Evidência e estado |
|---|---|---|---|---|---|---|---|
| CLI-UI-001–003, 011, 019, 024, 106–107, 109–110, 112, 160 | Criar PF, CPF inválido, pesquisar, editar, confirmar/cancelar exclusão; criar PJ e recuperar razão social/nome fantasia | `/cliente/listar`; `cliente.ts`, `cadastro-cliente.ts` | `GET/POST/PUT/DELETE /api/v1/clientes`; `ClienteController`, `ClienteService`, `ClienteRepository` | `cliente` | Controller exige `ADMIN` ou autoridade de clientes; PostgreSQL DEV | Cadastro PF/PJ e edição passaram; CPF inválido mantém formulário; cancelamento preserva; exclusão retorna 204 | `crud.spec.ts`; exercitado. Campos e limites adicionais pendentes. |
| CLI-UI-004, 005, 029, 035, 037 | Abrir filtro avançado, pesquisar nome fantasia, filtrar situação e remover filtros | `cliente.ts`, `cliente.html` | `GET /api/v1/clientes` com `busca`, `nomeFantasia`, `status`, `page`, `size`; `ClienteService` | `cliente` | Consulta protegida por permissão de visualização | Ativo/inativo e limpeza dos parâmetros observados; outros filtros e combinações pendentes | `crud.spec.ts`; exercitado. |
| CLI-UI-008 | Baixar modelo CSV | `downloadCsvTemplate()` | Download local de `neritech-modelo-clientes.csv`; sem chamada de escrita ao backend | Não aplicável | Ação disponível na listagem | Nome do arquivo validado; importação de arquivo/retorno de erros não foi executada | `crud.spec.ts`; exercitado apenas para o modelo. |
| CLI-UI-010, 020–023, 045, 047 | Paginar, alterar tamanho, selecionar colunas e persistir preferência após recarregar | `cliente.ts`, `cliente.html` | `GET /api/v1/clientes`; colunas armazenadas no `localStorage` do navegador | `cliente`; preferência local | Permissão de visualização | 11 registros sintéticos atravessaram páginas 1/2, tamanho 25, filtro de status; colunas Contato/Veículos persistiram | `crud.spec.ts`; exercitado. Ordenação, busca de colunas e reordenação pendentes. |
| CLI-UI-012, 015–017, 048, 050–053 | Criar categoria, atribuir e remover associação | `cliente.ts`, popover e diálogo de categoria | `POST /api/v1/itens-configuracao`; `PATCH /api/v1/clientes/{id}/categoria`; `ItensConfiguracaoService` | `cliente` e configuração de itens | Escrita protegida; depende do cliente e da configuração da empresa | Criação, vínculo e remoção passaram; falhas, duplicidade e permissões parciais pendentes | `crud.spec.ts`; exercitado com limpeza. |
| SEC-CLI-01 | Negar consulta e criação sem sessão | API Playwright sem estado autenticado | `GET/POST /api/v1/clientes` | Sem escrita | Autenticação Spring Security | Ambos retornaram 401 ou 403; nenhum cliente foi criado | `crud.spec.ts`; exercitado. Testes de cargos/permissões parciais pendentes. |
| SEC-CLI-02 | Isolar duas empresas e rejeitar tenant adulterado | Login real da empresa QA B; listagem e consulta | `GET /api/v1/clientes`, `GET /api/v1/clientes/{id}` | `cliente.empresa_id` / escopo de tenant | JWT e tenant da sessão; duas empresas QA independentes | ID da empresa A retornou 404 na B; busca vazia; cabeçalho forjado não concedeu acesso | `crud.spec.ts`; exercitado. Alterar/excluir/exportar cruzado e matriz de cargos pendentes. |
| CLI-UI-203 (parcial) | Validar CEP válido e inválido | Drawer de endereço ainda não percorrido | `POST /api/v1/clientes/{id}/enderecos` | `enderecos_clientes` | Permissão de edição; dependente do cliente | API rejeitou letras, zeros e tamanho incorreto e aceitou CEP válido | `crud.spec.ts`; parcial: máscara, feedback e persistência visual pendentes. |
| INT-CLI-01 | Preservar cliente/endereço ligados a OS, bloquear exclusão e recuperar documento | Jornada cliente + OS e arquivo por API autenticada | `/api/v1/clientes/{id}/enderecos`, `/api/v1/ordens-servico`, `/api/v1/relatorios/os/{id}`, `/api/v1/clientes/{id}/documentos` | `cliente`, `enderecos_clientes`, `ordens_servico`, `documentos_clientes` | Tenant da empresa QA; OS exige cliente da mesma empresa | CEPs inválidos rejeitados; exclusão do cliente vinculado respondeu 409; inativação preservou OS/endereço; PDF válido; upload/download de bytes iguais; cleanup passou | `crud.spec.ts`; Playwright e Java. UI completa de documentos/endereço pendente. |
| INT-CLI-02 | Criar, editar, localizar e excluir veículo ligado a cliente sintético | `/veiculo` | `/api/v1/veiculos`; `VeiculoService` | `veiculos` | Cliente e veículo no mesmo tenant | CRUD manual, pesquisa por placa, edição e exclusão passaram; limpeza do cliente passou | `veiculos.spec.ts`; Playwright e testes Java. Outros caminhos do histórico pendentes. |
| QUAL-CLI-01 | Responsividade do drawer PF e apresentação de tema/toast | `/cliente/listar`, drawer de cadastro | Sem chamada externa | Não aplicável | Navegador Chromium | Botão permaneceu dentro da viewport em 320, 375, 390, 768, 1024, 1280, 1440 e 1920 px; tema escuro e sobreposição do toast observados por assertions e screenshot | `crud.spec.ts`; exercitado. WCAG, zoom 200%, leitor de tela e revisão visual humana pendentes. |

## Componentes, serviços e persistência identificados

- Frontend: `FrontEnd/src/app/app.routes.ts`, `routes/cliente/cliente/cliente.ts`, `.html`, `.scss`, `cliente.service.ts`, cadastro de cliente, navegação de clientes e tela de veículos/histórico.
- Backend: `ClienteController`, `ClienteService`, `ClienteRepository`, `ClienteSpecification`; controllers/services separados para contatos, endereços e documentos; `VeiculoService` e APIs de ordem de serviço/relatório.
- Entidades/tabelas verificadas no código: `Cliente` (`cliente`), `ContatoCliente` (`contatos_clientes`), `EnderecoCliente` (`enderecos_clientes`), `DocumentoCliente` (`documentos_clientes`), `Veiculo` (`veiculos`) e `OrdemServico` (`ordens_servico`). Cliente, contatos, endereços, documentos e veículos usam `TenantEntity`.
- Flyway: 30 migrations validadas no PostgreSQL DEV, versão 385. A migration `V385__proteger_cliente_historico_ordens_servico.sql` mantém a FK composta cliente/empresa e protege o histórico de OS.
- Nenhuma migration ou API de produção foi alterada nesta rodada.

## Itens sem evidência suficiente

- Validação individual de todos os 218 controles, campos, limites, formatos, documentos, combinações e recuperação após reload.
- Acesso por usuário somente leitura, operador, usuário inativo e permissões parciais para cada ação. O seed disponível oferece administradores de duas empresas QA.
- Fluxos visuais completos de endereços, contatos e documentos; importação de arquivo CSV; impressão e configuração de etiquetas; filtros de gênero, placa e período; ordenação crescente/decrescente; reordenação de colunas.
- Todos os módulos dependentes (CRM, atendimento, orçamento, venda, financeiro e fiscal). A integração exercitada foi cliente → endereço → OS → PDF/documento.
- WCAG 2.2 AA, leitores de tela, contraste completo, falha de rede/sessão, rate limit, upload malicioso, concorrência, volume alto e medições reais de performance.
- Serviços externos, e-mail, WhatsApp, FIPE, pagamentos e emissão fiscal não foram chamados; permanecem fora da evidência local.

## Comandos e artefatos

- Playwright da tela: `bash scripts/dev/test.sh --codex-cloud --saas-only --skip-stripe-health tests/04-clientes`
- Unitários Angular do domínio: `ng test --watch=false --browsers=ChromeHeadless --include='src/app/routes/cliente/**/*.spec.ts'`
- Java integrado: `DOCKER_HOST=unix:///var/run/docker.sock bash scripts/dev/test-backend.sh -Dtest=ClientePostgresIntegrationTest,ContatoClienteControllerTest,ClienteMapperComplementaresTest,DocumentoClienteServiceTest,ExclusaoClienteServiceTest,HistoricoVeiculoControllerTest,VeiculoServiceTenantTest,VeiculoPostgresIntegrationTest,OrdemServicoTenantIntegrationTest,ClientesJasperTemplateTest`
- Relatórios locais, não versionados: `FrontEnd/playwright-report/`, `FrontEnd/test-results/results.json`, `results.xml`, screenshots e traces de falha. Sessão autenticada e credenciais permanecem em `.dev`/`playwright/.auth` ignorados pelo Git.
