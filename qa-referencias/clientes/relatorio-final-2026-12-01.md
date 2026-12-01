# Relatório final — Gerenciar clientes

**Data:** 01/12/2026
**Rota principal:** `/cliente/listar`
**Módulo:** Clientes
**Branch:** `neritech/master`
**Base desta etapa:** `81a2abd1`
**Parecer:** **PARCIALMENTE HOMOLOGADO — NO-GO para considerar a homologação integral concluída.**

## Resultado

Os fluxos exercitados usaram autenticação, backend Spring Boot e PostgreSQL DEV reais. Nesta retomada, os cenários focados de paginação/colunas e etiquetas passaram 2/2 cada (setup de login real + cenário), e a regressão `tests/04-clientes` passou 15/15, sem falhas, skips ou instabilidade. A execução completa confirmou CRUD PF/PJ, filtros e paginação, buscas/reordenação/restauração de colunas, endereço principal e contatos canônicos da empresa nas etiquetas, além da recuperação de erro, categorias, isolamento entre empresas, histórico de OS, anexos, veículo, edição cadastral, contatos e endereços. Uma execução focada anterior observou uma resposta incoerente isolada ao editar contato; duas execuções focadas seguintes e as regressões completas passaram com verificações explícitas do formulário e do payload. A causa não foi reproduzida e permanece sob observação.

O resultado permanece parcial porque o inventário inclui 224 controles: 162 têm ao menos um cenário executado (72,3%) e 62 ainda não têm evidência suficiente. A suíte cobre caminhos representativos, não valida individualmente todos os campos e fluxos solicitados.

## Funcionalidades e correções

- **Implementadas no produto nesta etapa:** importação CSV real na listagem de clientes; o botão de modelo foi separado do seletor de arquivo. O fluxo valida cabeçalho/campos, tem limites de 5 MB/500 linhas, loteia a gravação pela API autenticada e mostra erros por linha; os limites precisam de teste nos extremos. A camada do painel de etiquetas foi elevada acima do sidenav, os toggles receberam nomes acessíveis e salvar/fechar a personalização não fecha mais o diálogo pai. Nenhuma API ou migration mudou; a regra `V385` e o carregamento condicional de colunas foram mantidos.
- **Endereço e contatos da empresa nas etiquetas:** ativado `Colunas do endereço`; os endereços dos clientes visíveis são consultados pela API existente, com até cinco chamadas simultâneas. A tela escolhe o endereço principal, inclui seus campos na prévia e na impressão com escape HTML, persiste a configuração e bloqueia a impressão se a consulta falhar, com opção de retry. O cabeçalho agora usa todos os contatos canônicos da empresa retornados pela API autenticada, preserva a ordem e múltiplos telefones/e-mails, permite ocultar/exibir, persiste a escolha e escapa o texto. O teste chama a API DEV real e usa contatos sintéticos apenas na resposta do navegador; não altera o cadastro nem registra valores reais da empresa.
- **Melhorias de QA:** isolamento e limpeza de dados sintéticos em testes de escrita; cliente próprio para o teste de veículo; seletor de status e autocomplete alinhados aos rótulos visíveis; jornadas de edição, contatos, endereços e anexos pela tela; screenshots preservadas em `evidencias/`.
- **Retomada de colunas:** extensão do cenário de paginação existente para buscar opções e selecionadas, fechar o diálogo pelo X/máscara, manter aberto ao clicar no conteúdo, reordenar em ambas as direções, restaurar os padrões sem salvar e conferir persistência após reload. A primeira execução apontou uma expectativa invertida no teste; o snapshot mostrou a aplicação restaurando a ordem como solicitado e o teste foi corrigido.
- **Produção alterada:** CSS global e template/componente Angular; sem alteração em backend, API ou migration.
- **Controles exercitados:** 162/224 (72,3%). **Parcial:** 0. **Sem evidência suficiente:** 62.

## Testes e banco

| Camada | Resultado |
|---|---|
| Playwright integrado focado | 2/2 passaram por cenário: setup com login real e cenário de paginação/colunas; setup com login real e cenário de etiquetas |
| Playwright integrado em `tests/04-clientes` | 15/15 passaram, incluindo setup com login real e 14 cenários de produto; 0 falhos, 0 ignorados ou instáveis |
| Angular unitário do domínio de clientes | 21/21 passaram após a implementação do componente/template; o ajuste posterior de CSS foi exercitado pela regressão completa |
| Java unitário/integração PostgreSQL isolado | 44/44 passaram no checkpoint anterior; sem alteração backend nesta retomada |
| PostgreSQL Codex Cloud DEV | PostgreSQL 16.16, `127.0.0.1:5434/nerisys`, `public`, `SELECT 1` aprovado |
| Compilação Angular DEV | Servidor de desenvolvimento recompilou a aplicação em 51 s; avisos preexistentes de `@import` Sass. Build de produção de 94 s consta do checkpoint anterior. |
| Flyway | 30 migrations validadas, versão 385, sem pendências |

Os relatórios HTML/JSON/JUnit e traces ficam em `FrontEnd/playwright-report/` e `FrontEnd/test-results/` no workspace e são ignorados pelo Git; screenshots das jornadas foram preservadas em `qa-referencias/clientes/evidencias/`. Sessões, credenciais e tokens não foram versionados.

## Segurança, privacidade e qualidade

- A API negou consulta e criação sem autenticação (401/403).
- A empresa QA B não leu o cliente da empresa A; a consulta por ID resultou em 404, a busca ficou vazia e o tenant adulterado não concedeu acesso.
- A exclusão de cliente referenciado por OS foi bloqueada com 409; a OS e endereço permaneceram após inativação.
- Upload/download do PDF via interface validou o nome e os bytes; MIME desconhecido e PDF com assinatura falsa foram rejeitados. A API anterior também validou `X-Content-Type-Options: nosniff`.
- Consulta após a regressão no PostgreSQL confirmou zero clientes/endereço sintéticos de etiquetas; paginação e CSV também terminaram sem registros dos prefixos QA desta execução. Os demais fluxos mantêm o cleanup `finally` validado em checkpoints anteriores.
- A viewport do formulário foi exercitada em 320, 375, 390, 768, 1024, 1280, 1440 e 1920 px. A checagem cobriu contenção do botão, não toda a interface em todas as dimensões.
- Acessibilidade completa, limites e falhas adicionais de anexos, permissões de perfis não administradores, auditoria/LGPD e performance ainda não foram homologadas. No teste de etiquetas, os três botões foram validados pela chamada de `window.print`; nenhum PDF foi salvo em arquivo.
- Serviços externos, envio de mensagens, pagamento e emissão fiscal não foram invocados.

## Pendências e decisão

Faltam 62 controles e validações adicionais de campos/perfis, falhas do serviço de mapa e clipboard, limites/falhas de anexos e CSV, PDF salvo/conteúdo completo de etiquetas, contatos do cliente e usuário emissor, ordenação crescente/decrescente da tabela, WCAG 2.2 AA, tolerância a falhas, concorrência/performance e integrações completas com CRM, atendimento, orçamento, vendas, financeiro e fiscal. O próximo controle a retomar é `CLI-UI-096` (usuário emissor nas etiquetas).

**Classificação:** PARCIALMENTE HOMOLOGADO.
**Parecer:** **NO-GO** para afirmar que todos os critérios de homologação integral foram atendidos. O avanço para HML deve ocorrer após fechar a matriz e validar os perfis/fluxos pendentes; HML e integrações externas não foram acessados nesta rodada.

## Arquivos modificados nesta rodada

- `FrontEnd/src/app/routes/cliente/cliente/cliente.ts`
- `FrontEnd/src/app/routes/cliente/cliente/cliente.html`
- `FrontEnd/src/app/routes/cliente/cliente/cliente.scss`
- `FrontEnd/tests/04-clientes/gerenciar-clientes/crud.spec.ts`
- `qa-referencias/clientes/inventario-controles-retomada.csv`
- `qa-referencias/clientes/matriz-homologacao-2026-12-01.md`
- `qa-referencias/clientes/checkpoint-2026-12-01.md`
- `qa-referencias/clientes/relatorio-final-2026-12-01.md`
- `qa-referencias/clientes/evidencias/etiquetas-clientes-configuradas.png`
- `qa-referencias/clientes/evidencias/etiquetas-clientes-contatos-empresa.png`
