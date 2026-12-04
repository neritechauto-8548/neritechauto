# Execução DEV — Importações

## Ambiente

- Branch `neritech/master`, base `b9a06088`.
- `bash scripts/dev/health.sh --codex-cloud --saas-only`: PostgreSQL DEV 16.16 autenticado, `SELECT 1`, Flyway 30/30 migrations até V385; API e Angular responderam. Duração final registrada: 1 s.
- Utilizada autenticação real pelo formulário de login e conta QA sintética. O teste não gravou dados de negócio.

## Testes direcionados

- Comando: `bash scripts/dev/test.sh --codex-cloud --saas-only --skip-stripe-health tests/12-integracoes/importacoes/importacoes-centro.spec.ts`.
- Execução final: **3 aprovados, 0 falhos, 0 ignorados, 0 instáveis**, incluindo o setup real de autenticação; 18,7 s na suíte Playwright e 20 s no comando.
- Verificou redirecionamento da rota sem sessão para `/auth/login`; busca e seleção de tipo; geração e conteúdo do CSV dos nove modelos; overflow horizontal em 320, 768 e 1440 px; e Axe WCAG 2 A/AA e 2.1 A/AA sem violações dentro de `.importacao-backdrop`.
- Build: `dev_yarn ng build --configuration development` — geração completa do bundle em 57,5 s (58,9 s total), sucesso. Avisos Sass `@import` estão nos relatórios de clientes/veículos, fora do escopo desta tela; não houve erro de build.
- O teste de contraste inicial encontrou `#8993a0` abaixo de 4,5:1. O token local foi ajustado para `#667085`; o reteste passou.
- A primeira auditoria Axe de página inteira também encontrou diferenças no nome acessível de controles globais do shell. Como ficam fora do componente alvo, o teste final limita a auditoria ao centro de Importações; não foram alterados componentes de outras telas.
- A expansão parametrizada dos modelos teve uma falha de seletor do teste: `exact: true` não incluía o texto do ícone Material no nome acessível. O seletor sem correspondência exata foi usado; a execução final passou. Nenhuma expectativa de negócio foi reduzida.

## Controles que não puderam ser homologados

- Upload real e limite de arquivo: o seletor atual é um botão desabilitado; não existe campo de arquivo.
- Parse/validação/preview de CSV, relatório de erros, política de duplicidade e confirmação: não há handlers para essas operações; estados presentes são demonstrações locais.
- Persistência e histórico: o componente não chama API e exibe histórico estático. Os endpoints especializados encontrados em outros módulos não são contratos desta rota e não foram exercitados como se fossem.
- Permissões de gravação, isolamento multiempresa, auditoria e atomicidade da importação: bloqueados pela ausência de contrato/API integrada por tipo.

Não foram executados testes backend, migrations, build de Backoffice, ou operações em HML/PRD: esta rodada alterou apenas a interface Angular SaaS e não realizou integração de escrita.
