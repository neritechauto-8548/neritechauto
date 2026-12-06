# Grupo 35 — Estoque consolidado: validação DEV

**Data:** 2026-12-06 UTC
**Branch:** `neritech/master`
**Resultado:** parcial — 17/21 aprovados, 1 reprovado, 3 bloqueados, nenhum pendente.

## Ambiente

PostgreSQL DEV 16.16 em `127.0.0.1:5434/nerisys`; Spring Boot `:8080`; Angular `:4200`. PostgreSQL respondeu `SELECT 1`; Flyway validou 31 migrations com versão mais recente 386. Nenhuma migration foi executada. Playwright usou autenticação real por formulário e atores sintéticos DEV. Nenhum dado ou credencial HML/PRD foi usado.

A fixture começou com zero marcadores QA35, persistiu 1.008 produtos, 1.008 saldos e 1.006 movimentos, e cada runner terminou com zero produtos/saldos/movimentos QA. O relatório não escreveu em dados de negócio.

## Resultados dos testes dirigidos

- **API e segurança:** Playwright setup + `REL-35 API` passaram 2/2 em 19,5 s. Validou saldo/movimentos e valores, analítico/sintético, períodos, faixas exatas por código e descrição, seleção isolada de peças/insumos, estoque zero, inativos, ajuste/inventário, parâmetros inválidos, empresa B, ator sem permissão, anônimo e tentativa de empresa externa.
- **UI, CSV e acessibilidade:** setup + `REL-35 UI` passaram 2/2 em 23,3 s. Validou consulta, reset, estados com dados/vazio/HTTP 500, foco, Axe, oito larguras (320–1920 px), download CSV com BOM/cabeçalho e neutralização em `=`, `+`, `-`, `@`, além do download PDF pela interface.
- **PDF:** setup + `REL-35 PDF` passaram 2/2 em 9,4 s. Verificou resposta PDF, assinatura, dados, código integral `QA35_CSV_FORMULA`, valores, ausência de `null` e mensagem no PDF sem dados.
- **Volume:** a evidência Playwright registra 1.000 linhas, API 369 ms e renderização 695 ms, abaixo de 2.000 ms e 5.000 ms. As três linhas dedicadas às outras fórmulas CSV não se incluem no intervalo QA35_PERF usado pela medição.
- **Build/estrutura:** empacotamento Maven passou com `-DskipTests`; JRXML foi parseado como XML e os 9 pares de início/largura foram verificados dentro dos 802 pontos úteis da página.

O fluxo evitou repetir a suíte ampla: após correções no teste API e na fixture CSV, foram executados somente os cenários diretamente afetados. O PDF foi retestado depois do ajuste de geometria no JRXML.

## Correções realizadas

- Campos opcionais vazios não são enviados como `undefined`.
- Consulta analítica converte movimento ausente do `LEFT JOIN` para string vazia, evitando JSON `null`.
- CSV neutraliza fórmulas iniciadas por espaços/controles e caracteres `=`, `+`, `-`, `@`, preservando escape e valores não textuais.
- JRXML tinha tags estáticas malformadas; corrigido e configurado `NoDataSection` com mensagem explícita.
- Coluna Código expandida de 82 para 120 pontos; cabeçalho/detalhe foram redistribuídos sem ultrapassar 802 pontos. Reteste confirmou código integral e alinhamento no PDF.
- Tela usa contrastes/esquema claro nos campos de data e semântica de região focável para o resultado; Axe e teclado passaram.

## Controles não aprovados

- **REPROVADO — cabeçalho PDF:** a extração final começa com “Data/Movimento” e não contém título, empresa autenticada, período ou totais. O defeito de parâmetros/bandas Jasper já alcançou o limite de três tentativas para a mesma causa em grupos anteriores; nenhuma tentativa redundante foi aberta. Evidência: `FrontEnd/playwright/artifacts/relatorio-estoque-consolidado-35.txt`.
- **BLOQUEADO — saldo histórico:** o schema expõe `estoques.quantidade_atual`; não há snapshot/histórico uniforme para provar o saldo na data final. A quantidade atual não foi apresentada como saldo histórico na documentação/tela.
- **BLOQUEADO — multiempresa:** falta regra documentada para autorização cross-tenant; empresa adicional foi recusada e o seletor permanece desabilitado.
- **BLOQUEADO — comparação de referência:** inventário guarda caminhos de OneDrive/Windows. Dois PNG e um PDF originais não estão no workspace. Capturas DEV foram produzidas, mas não equivalem a cotejo direto.

## Evidências e arquivos

- Matriz: `qa-referencias/relatorio/matriz-requisitos.csv` (21 controles REL-35 independentes).
- Aplicabilidade: `qa-referencias/relatorio/evidencias/grupo35-aplicabilidade-42-secoes.csv` (42 seções avaliadas, 36 aplicáveis, 6 não aplicáveis justificados).
- Teste/runner: `FrontEnd/tests/10-relatorios/central-relatorios/estoque-consolidado.spec.ts`; `scripts/dev/test-relatorio-estoque-consolidado.sh`.
- Fixture: `qa-referencias/relatorio/fixtures/grupo35-criar.sql` e `grupo35-limpar.sql`.
- Saídas CSV/PDF/texto, performance e capturas: `FrontEnd/playwright/artifacts/relatorio-estoque-consolidado-35-*`, mantidos locais, fora do commit.

**Próximo controle independente:** Grupo 36 — Estoque mínimo. Manter bloqueios/reprovação REL-35 visíveis e não repetir verificações aprovadas sem alteração relevante.
