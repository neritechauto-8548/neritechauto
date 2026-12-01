# Relatório final — Gerenciar clientes

**Data:** 01/12/2026
**Rota principal:** `/cliente/listar`
**Módulo:** Clientes
**Branch:** `neritech/master`
**Base desta etapa:** `ecdc566b`
**Parecer:** **PARCIALMENTE HOMOLOGADO — NO-GO para considerar a homologação integral concluída.**

## Resultado

Os fluxos exercitados usaram autenticação, backend Spring Boot e PostgreSQL DEV reais. A regressão final `tests/04-clientes` passou 15/15, incluindo o cenário de etiquetas e a importação CSV parcial; confirmou CRUD PF/PJ, filtros e paginação, categorias, isolamento entre empresas, histórico de OS, anexos, veículo, edição cadastral, contatos e endereços. Uma execução focada observou uma resposta incoerente isolada ao editar contato; duas execuções focadas seguintes e as regressões completas passaram com verificações explícitas do formulário e do payload. A causa não foi reproduzida e permanece sob observação.

O resultado permanece parcial porque o inventário inclui 224 controles: 152 têm ao menos um cenário executado (67,9%) e 72 ainda não têm evidência suficiente. A suíte cobre caminhos representativos, não valida individualmente todos os campos e fluxos solicitados.

## Funcionalidades e correções

- **Implementadas no produto nesta etapa:** importação CSV real na listagem de clientes; o botão de modelo foi separado do seletor de arquivo. O fluxo valida cabeçalho/campos, tem limites de 5 MB/500 linhas, loteia a gravação pela API autenticada e mostra erros por linha; os limites precisam de teste nos extremos. A camada do painel de etiquetas foi elevada acima do sidenav, os toggles receberam nomes acessíveis e salvar/fechar a personalização não fecha mais o diálogo pai. Nenhuma API ou migration mudou; a regra `V385` e o carregamento condicional de colunas foram mantidos.
- **Melhorias de QA:** isolamento e limpeza de dados sintéticos em testes de escrita; cliente próprio para o teste de veículo; seletor de status e autocomplete alinhados aos rótulos visíveis; jornadas de edição, contatos, endereços e anexos pela tela; screenshots preservadas em `evidencias/`.
- **Produção alterada:** CSS global e template/componente Angular; sem alteração em backend, API ou migration.
- **Controles exercitados:** 152/224 (67,9%). **Parcial:** 0. **Sem evidência suficiente:** 72.

## Testes e banco

| Camada | Resultado |
|---|---|
| Playwright integrado em `tests/04-clientes` | 15/15 passaram, incluindo setup com login real e 14 cenários de produto; 0 falhos, 0 ignorados ou instáveis |
| Angular unitário do domínio de clientes | 21/21 passaram após as alterações da tela; ChromeHeadless via Chromium disponível no ambiente |
| Java unitário/integração PostgreSQL isolado | 44/44 passaram no checkpoint anterior; sem alteração backend nesta retomada |
| PostgreSQL Codex Cloud DEV | PostgreSQL 16.16, `127.0.0.1:5434/nerisys`, `public`, `SELECT 1` aprovado |
| Build Angular DEV | Passou em 94 s; avisos preexistentes de `@import` Sass |
| Flyway | 30 migrations validadas, versão 385, sem pendências |

Os relatórios HTML/JSON/JUnit e traces ficam em `FrontEnd/playwright-report/` e `FrontEnd/test-results/` no workspace e são ignorados pelo Git; screenshots das jornadas foram preservadas em `qa-referencias/clientes/evidencias/`. Sessões, credenciais e tokens não foram versionados.

## Segurança, privacidade e qualidade

- A API negou consulta e criação sem autenticação (401/403).
- A empresa QA B não leu o cliente da empresa A; a consulta por ID resultou em 404, a busca ficou vazia e o tenant adulterado não concedeu acesso.
- A exclusão de cliente referenciado por OS foi bloqueada com 409; a OS e endereço permaneceram após inativação.
- Upload/download do PDF via interface validou o nome e os bytes; MIME desconhecido e PDF com assinatura falsa foram rejeitados. A API anterior também validou `X-Content-Type-Options: nosniff`.
- Consulta final no PostgreSQL confirmou zero clientes/contatos/endereço/documentos/veículos/OS sintéticos da rodada.
- A viewport do formulário foi exercitada em 320, 375, 390, 768, 1024, 1280, 1440 e 1920 px. A checagem cobriu contenção do botão, não toda a interface em todas as dimensões.
- Acessibilidade completa, limites e falhas adicionais de anexos, permissões de perfis não administradores, auditoria/LGPD e performance ainda não foram homologadas. No teste de etiquetas, os três botões foram validados pela chamada de `window.print`; nenhum PDF foi salvo em arquivo.
- Serviços externos, envio de mensagens, pagamento e emissão fiscal não foram invocados.

## Pendências e decisão

Faltam 72 controles e validações adicionais de campos/perfis, falhas do serviço de mapa e clipboard, limites/falhas de anexos e CSV, PDF salvo/conteúdo completo de etiquetas, ordenação/reordenação, WCAG 2.2 AA, tolerância a falhas, concorrência/performance e integrações completas com CRM, atendimento, orçamento, vendas, financeiro e fiscal.

**Classificação:** PARCIALMENTE HOMOLOGADO.
**Parecer:** **NO-GO** para afirmar que todos os critérios de homologação integral foram atendidos. O avanço para HML deve ocorrer após fechar a matriz e validar os perfis/fluxos pendentes; HML e integrações externas não foram acessados nesta rodada.

## Arquivos modificados nesta rodada

- `FrontEnd/tests/04-clientes/gerenciar-clientes/crud.spec.ts`
- `FrontEnd/src/app/routes/cliente/cliente/cliente.html`
- `FrontEnd/src/styles.scss`
- `qa-referencias/clientes/inventario-controles-retomada.csv`
- `qa-referencias/clientes/matriz-homologacao-2026-12-01.md`
- `qa-referencias/clientes/checkpoint-2026-12-01.md`
- `qa-referencias/clientes/relatorio-final-2026-12-01.md`
- `qa-referencias/clientes/evidencias/cliente-enderecos-e-contatos-crud.png`
- `qa-referencias/clientes/evidencias/cliente-anexos-ui.png`
- `qa-referencias/clientes/evidencias/importacao-csv-clientes.png`
- `qa-referencias/clientes/evidencias/etiquetas-clientes-configuradas.png`
