# Grupo 29 — Evidências de homologação do relatório Compras

## Parecer atual

Estado **parcial**. A matriz possui 14 controles: 10 APROVADOS, 3 BLOQUEADOS, 1 REPROVADO e nenhum PENDENTE. Portanto, a tela não está homologada integralmente.

Os PNGs de referência estão listados no inventário por caminhos Windows, mas não estão disponíveis no checkout para comparação visual. As 42 seções foram classificadas: 36 aplicáveis e 6 não aplicáveis, com justificativas em `grupo29-aplicabilidade-42-secoes.csv`.

## Ambiente e persistência

- PostgreSQL DEV autenticado em `127.0.0.1:5434/nerisys`, versão 16.16; `SELECT 1` respondeu.
- Flyway validou 31 migrations bem-sucedidas, versão mais recente 386; nenhuma migration foi aplicada para esta tela.
- Spring Boot DEV e Angular responderam nos health checks. Backend executado no perfil `dev`; nenhum teste usou HML ou PRD.
- Fixture temporária `QA29_` inseriu quatro compras, três itens, um produto e um fornecedor; o runner verificou zero resíduos após cada execução.
- O build final do backend e do JRXML terminou com `BUILD SUCCESS` em 4,24 s. A compilação Angular e o servidor DEV já estavam saudáveis; o rebuild incremental final registrado foi 8,442 s.

## Execução dirigida

- A consulta API verificou períodos por lançamento/emissão, cinco agrupamentos, situações, filtros avançados, categorias persistidas, rejeição de intervalo invertido e limite de tenant. O cenário de regra de negócio passou.
- O cenário de autenticação e segurança usou login real: admin acessou, empresa B recebeu somente dados de B e usuário sem permissão recebeu 403. Passou.
- O cenário de interface passou: Axe sem violações, foco por teclado e sem overflow em 320, 375, 390, 768, 1024, 1280, 1440 e 1920 px. O Playwright reportou 2/2 testes, incluindo setup de autenticação, em 12,8 s; a fixture foi limpa.
- CSV preenchido e vazio passaram: BOM, cabeçalho, neutralização da fórmula `=`, e ausência de registro da outra empresa.
- PDF preenchido retorna HTTP 200 e assinatura `%PDF-`; itens e identificador completo aparecem. Porém, empresa, título, período e total não aparecem no texto do PDF, reprovando o critério do cabeçalho.
- PDF vazio retorna a mensagem “Nenhuma compra encontrada para os filtros.”; CSV vazio preserva o cabeçalho.
- Uma execução do grep global para `estado vazio` também selecionou testes de Kits, Histórico de Veículos e Fornecedores. Seus resultados não foram usados nesta homologação. O runner foi corrigido para executar explicitamente apenas `compras.spec.ts`.
- Um cenário separado carregou 1.110 compras sintéticas e mediu 10/100/1.000 linhas: consulta em 197/117/142 ms e consulta+renderização em 231/163/858 ms. Contagens exatas; todos os tempos ficaram abaixo dos limites de 2 s/5 s. A fixture opcional foi removida e o runner confirmou zero registros. O controle de desempenho está aprovado.

## Defeitos e bloqueios

- **REPROVADO — PDF sem metadados:** o PDF válido não imprime empresa, título, período ou total. Foram tentadas três disposições da banda (ordem da banda, `pageHeader` e conteúdo em `columnHeader`/`noData`); o defeito persistiu. A disposição temporária foi revertida e novas tentativas da mesma causa não foram feitas. O identificador de documento truncado foi corrigido ampliando sua coluna e reduzindo a largura da coluna de item, mantendo o limite da tabela.
- **BLOQUEADO — Serviços:** `produtos.tipo_produto` não classifica serviço em compra; UI mantém a opção desabilitada e API a rejeita. Não foi criada regra ou migration por suposição.
- **BLOQUEADO — várias empresas:** falta comprovação da permissão/regra que autoriza seleção múltipla. Isolamento entre empresas está aprovado separadamente.
- **BLOQUEADO — comparação visual:** arquivos PNG originais não estão no workspace; inventário mantém os caminhos de origem e o controle aguarda os arquivos.

O spec contém seis jornadas funcionais; cinco passaram e a exportação PDF preenchida falhou exclusivamente no conteúdo do cabeçalho. O setup de autenticação real é reportado pelo Playwright separadamente.

## Artefatos

- Spec e runner: `FrontEnd/tests/10-relatorios/central-relatorios/compras.spec.ts` e `scripts/dev/test-relatorio-compras.sh`.
- Fixtures: `qa-referencias/relatorio/fixtures/grupo29-criar.sql`, `grupo29-limpar.sql`, `grupo29-performance-criar.sql` e `grupo29-performance-limpar.sql`. A massa de desempenho só é criada com `RELATORIO_COMPRAS_PERFORMANCE=1`.
- Saídas sintéticas: `FrontEnd/playwright/artifacts/relatorio-compras-29.png`, `.csv`, `.pdf`, `-pdf-texto.txt`, `-vazio.csv`, `-vazio.pdf`, `-vazio-pdf-texto.txt` e `-counts.json`.
- Status verificáveis: `qa-referencias/relatorio/matriz-requisitos.csv`, controles `REL-29-*`.
