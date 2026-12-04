# Checkpoint — Importações

## Retomada — 04/12/2026

- Rota: `/importacoes/visual` (com redirecionamento de `/importacoes`); branch `neritech/master`.
- Base deste marco: `d5b5f27d` (`fix(importacoes): generate CSV templates and add QA coverage`).
- Escopo: nove modelos CSV (Clientes, Fornecedores, Veículos, Serviços, Peças, NCM, Plano de contas, Financeiro e Ordens de serviço) e Histórico.
- Matriz independente: **6/11 APROVADOS, 4/11 REPROVADOS, 1/11 BLOQUEADO**. Os controles aprovados anteriormente foram preservados; nenhum foi reexecutado sem mudança relevante.
- Aplicabilidade: 40 seções aplicáveis e 2 não aplicáveis (02 e 34), com justificativas em [aplicabilidade-42-secoes.csv](aplicabilidade-42-secoes.csv).

## Marco concluído: seleção e validação local de CSV

- A área de arquivo aceita seleção e arrastar/soltar, recusa extensão diferente de `.csv`, arquivo vazio e arquivos acima de 200 MB; o limite exato é permitido.
- O leitor processa CSV UTF-8 com BOM, `;`, aspas escapadas, CRLF e campos multiline sem carregar o arquivo inteiro em memória. Cabeçalhos, contagem de colunas, obrigatoriedade, formatos declarados e limite de linhas são verificados.
- Erros reais identificam arquivo, linha e coluna. A interface mostra até 200 ocorrências; o download exporta até 5.000 detalhes. Valores iniciados como fórmulas de planilha são neutralizados no CSV de erros.
- Os nove modelos passaram por um exemplo válido e exibiram contadores calculados. A validação continua local; o botão de gravação fica desabilitado e explica que não há integração de escrita.
- Estados fictícios de fila/sucesso/detalhe e histórico fixo foram removidos do fluxo acessível. O Histórico informa que a API ainda não está integrada.
- O banco DEV permaneceu somente leitura nesta etapa. Não houve chamadas de escrita, persistência, migration ou mudança em HML/PRD.

## Evidências deste marco

- `importacoes-csv.spec.ts`: 7/7 testes unitários passaram no Chromium do sistema.
- `importacoes-centro.spec.ts`: 5/5 testes Playwright passaram em 21,8 s, com sessão DEV existente; cobriu redirecionamento sem sessão, autenticação aceita, busca/modelos, responsividade/Axe, nove modelos válidos, arquivo/extensão/cabeçalho/linha, download de erros, neutralização de fórmula e 5.001 linhas do NCM.
- `ng build --configuration development`, com `NG_BUILD_MAX_WORKERS=1`: sucesso em 47,8 s. Uma execução anterior sem limite de workers terminou com código 137; limitar workers resolveu a pressão de recursos. Avisos Sass `@import` permanecem em relatórios fora do escopo.
- `bash scripts/dev/health.sh --codex-cloud --saas-only`: PostgreSQL DEV 16.16 autenticado, `SELECT 1`, 30 migrations Flyway até V385, backend e Angular saudáveis.
- Comandos, ambiente e limitações de autenticação estão em [execucao-dev.md](evidencias/execucao-dev.md).

## Pendências reais

- **IM-06/07 — Reprovados:** política de duplicidade, confirmação, operações de domínio e transações ainda não estão conectadas. Os contratos existentes variam entre tipos e não há um endpoint transacional único para este centro.
- **IM-08 — Reprovado:** não há histórico tenant-scoped na API; a interface agora evita mostrar registros demonstrativos como reais.
- **IM-09 — Reprovado:** download de erros locais funciona, mas fila, cancelamento, detalhe e resultados persistidos dependem de uma execução no servidor, que não existe nesta rota.
- **IM-10 — Bloqueado:** não há operação de gravação integrada para exercitar permissões por tipo, isolamento entre empresas ou autorização no servidor. Não foram inferidos privilégios.

## Próxima retomada

Mapear os contratos de domínio e de segurança para cada tipo e continuar pela persistência/isolamento, começando pelos importadores backend já existentes. Reutilizar os testes locais aprovados, acrescentando somente os controles de negócio que essas integrações puderem exercitar com transação e tenant definidos. Não reintroduzir estados estáticos de sucesso nem considerar a etapa local como homologação integral.

## Preservação do workspace

As alterações alheias a Importações permaneceram fora do staging: `Backoffice/next-env.d.ts`, os PNGs em `FrontEnd/artifacts/compras-item-*`, `PortalCliente/next-env.d.ts`, `landpage/next-env.d.ts` e `Backoffice/tsconfig.tsbuildinfo`.
