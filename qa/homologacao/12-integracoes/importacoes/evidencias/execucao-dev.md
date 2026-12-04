# Execução DEV — Importações

## Ambiente e integridade

- Branch `neritech/master`; base do marco `d5b5f27d`.
- `bash scripts/dev/health.sh --codex-cloud --saas-only`: PostgreSQL DEV 16.16 em `127.0.0.1:5434/nerisys`, `SELECT 1`, 30 migrations Flyway até V385; backend e Angular responderam. A execução levou menos de um segundo.
- Nenhum dado de negócio foi gravado, nenhuma migration foi criada e nenhum ambiente HML/PRD foi utilizado.
- O setup automatizado de login não foi chamado porque esta sessão não tinha as variáveis de senha de QA. O Playwright reutilizou o storage state DEV já presente (não versionado); a tela autenticada abriu e o teste sem sessão redirecionou a `/auth/login`. O conteúdo do arquivo de sessão não foi inspecionado ou alterado, e ele não será incluído no commit.

## Testes unitários

- Comando: `CHROME_BIN=/usr/bin/chromium ./node_modules/.bin/ng test --watch=false --browsers=ChromeHeadless --include=src/app/routes/importacoes/importacoes-csv.spec.ts`.
- Resultado: **7/7 aprovados**. Cobertura: BOM, delimitador, aspas escapadas, multiline, CSV malformado, interrupção antecipada, cabeçalhos, arquivo vazio/limite, proteção contra fórmulas, campos obrigatórios, datas, documento e valores enumerados.

## Playwright direcionado

- Comando: `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium node playwright/qa.mjs run dev tests/12-integracoes/importacoes/importacoes-centro.spec.ts --no-deps`.
- Resultado: **5/5 aprovados em 21,8 s**.
- Cobriu: sessão obrigatória; busca e seleção dos nove modelos; downloads de modelo; largura de 320/768/1440 px; Axe A/AA e WCAG 2.1 A/AA sem violações no centro; CSV válido de cada tipo; extensão inválida; cabeçalho/colunas/campos inválidos; exportação de erros com neutralização de fórmulas; limite de 5.000 linhas do NCM.
- A verificação de persistência no PostgreSQL não se aplica ao marco: nenhuma rota de gravação foi chamada. Controles de persistência e isolamento permanecem pendentes.

## Build

- Comando: `NG_BUILD_MAX_WORKERS=1 ./node_modules/.bin/ng build --configuration development`.
- Resultado: bundle Angular concluído em **47,8 s**. A primeira execução sem limite de workers encerrou com código 137; limitar o paralelismo permitiu concluir sem reiniciar serviços.
- Permanecem avisos Sass `@import` nos relatórios de clientes e veículos, módulos fora deste escopo; não houve erro de compilação.

## Tentativas e correções registradas

- Uma execução E2E foi bloqueada pelo overlay TS7030 (callback sem retorno em todos os caminhos); a implementação foi corrigida e o build/testes subsequentes passaram.
- Uma asserção E2E esperava texto ambíguo e foi restringida ao heading correto; a segunda execução passou.
- O teste do limite gerou milhares de erros de largura e expôs excesso de renderização; a amostra visual foi limitada a 200 linhas, preservando até 5.000 registros no relatório. O reteste específico e a suíte completa passaram.
- Nenhuma tentativa repetiu causas já resolvidas; os testes aprovados anteriormente de busca/modelos/responsividade foram reutilizados até o marco de regressão final, quando a suíte da tela foi executada novamente.

## Retomada — 04/12/2026: integração transacional de Serviços

- Branch `neritech/master`, base `28dbb596`. DEV foi validado novamente: PostgreSQL 16.16 autenticado em `127.0.0.1:5434/nerisys`, `SELECT 1`, 30 migrations Flyway até V385, sem migration pendente; API e Angular responderam pelo `start.sh`. Nenhuma alteração em HML/PRD.
- O importador de Serviços usa a sessão real existente do Playwright e o endpoint de domínio autenticado. Importações sintéticas foram gravadas no tenant QA e encontradas na tela de catálogo; registros de teste das tentativas positivas permanecem no DEV. Nenhum dado foi apagado.
- Playwright direcionado: 3 testes passaram em 13,2 s (nove modelos, CSV inválido/relatório, limite NCM); regras específicas de Serviços 1/1 em 5,7 s; cancelamento 1/1 em 5,9 s, repetido em 4,9 s após limitar o z-index à máscara que contém a confirmação global; importação real, busca, duplicidade no registro existente e mensagem de rejeição 1/1 em 11,2 s. A barreira de confirmação anteriormente inacessível foi corrigida acima do overlay Importações.
- Os dois testes de rota e catálogo/Axe passaram no início da execução anterior e foram reutilizados, pois as mudanças de confirmação não alteram a rota nem o conteúdo acessível quando o diálogo está fechado. Assim, os oito casos da tela têm aprovação distribuída em execuções direcionadas; não foi executada uma única rodada final de toda a spec após as correções.
- O backend executou `RecursosReferenciaIntegracaoTest#importaServicoComSubareaEAplicaPrecoSomenteNaEmpresaAutenticada` no PostgreSQL 16.16 isolado do Testcontainers: 1/1 passou em 57,6 s. Verificou persistência da observação, isolamento entre empresas, 403 para LEITOR e rollback (sem serviço/área parcial) diante de código duplicado no mesmo lote, que retorna 422. A duplicidade de código já cadastrado é rejeitada pela regra do domínio com HTTP 400 e foi verificada também no fluxo real do Playwright.
- `RecursosReferenciaControllerTest`: 12/12 unitários aprovados em execução anterior, sem mudança posterior no controlador além do DTO opcional de observação já incluído nessa execução.
- Build Angular de desenvolvimento concluiu em 54,2 s com `NG_BUILD_MAX_WORKERS=1` e servidor Angular parado. Depois do último ajuste de seletor CSS, o servidor de desenvolvimento recompilou a folha e o Playwright focado passou. Persistiram avisos Sass `@import` em relatórios e aviso de metadados antigos do pacote `baseline-browser-mapping`; nenhum bloqueou o build.
- A primeira rodada Playwright desta retomada expôs o z-index incorreto (confirmação global 22000 abaixo de Importações 25000); o teste focado passou depois da correção. A execução após o patch de rollback primeiro encontrou que a API retorna 422, corrigiu a expectativa e passou. No E2E de duplicidade houve três tentativas: primeiro status incorreto, depois colisão de mensagem/toast e descrição repetida; a terceira passou após usar descrição distinta e selecionar o alerta inline. Nenhum ciclo excedeu três tentativas.
- O inicializador DEV levou de 82 a 89 s por reinicialização observada; `health.sh` confirmou integridade e não recriou o banco. O build foi separado dos serviços para evitar a pressão de memória já observada em rodadas anteriores.

## Limite de escopo e trabalho restante

- IM-06/07 seguem reprovados para o centro completo: Serviços está integrado, mas os outros oito modelos estão desabilitados e não há histórico/resultado por linha de execução. IM-08/09 também permanecem reprovados; IM-10 passou para aprovado para a operação atual, com segurança e tenant demonstrados.
- Foi mapeada uma importação de fornecedor existente, mas o contrato aceita menos campos do que o modelo CSV atual; não foi ativada para evitar perda silenciosa. A rota de importação financeira aceita `empresaId` opcional e persiste em tabela de históricos migrados, então requer revisão de autorização e destino antes do uso. A rota de OS tem contrato próprio e ainda não foi mapeada ao modelo do centro. Clientes, veículos, peças, NCM e plano de contas seguem sem importadores de domínio confirmados.
- O próximo checkpoint deve continuar pelas importações restantes somente após mapear os campos completos, permissões, tenant, duplicidade e atomicidade de cada contrato; depois implementar/validar histórico de execução se houver serviço de domínio correspondente.

## Retomada — 04/12/2026: integração de Fornecedores

- Base do incremento: commit `81d2653d` em `neritech/master`. DEV foi inicializado apenas para SaaS; Postgres local `127.0.0.1:5434/nerisys`, `SELECT 1`, 30 migrations Flyway até V385, backend e Angular saudáveis. O processo não mostrou migration pendente e não houve alteração HML/PRD.
- O importador mapeia os campos completos declarados no modelo para `FornecedorRequest`, limita o lote a 500 e mantém transação. Backend compila em `mvn -Dmaven.test.skip=true package` (**25,8 s**). O endpoint mantém autorização e tenant atuais; documento e email são validados antes de gravar.
- Angular unitário: `ng test --watch=false --browsers=ChromeHeadless --include=src/app/routes/importacoes/importacoes-csv.spec.ts` — **7/7 aprovados**. Inclui a nova regra de CEP no formato `00000000` ou `00000-000` e regras de email.
- Integração backend: `FornecedorTenantIntegrationTest#importacaoDoCentroPersisteCamposCompletosEAplicaTenantEPermissao` — **1/1 aprovado** com PostgreSQL Testcontainers 16.16 (37,8 s de teste; 63 s Maven). Verificou rejeição de email e UF inválidos sem persistência, nome fantasia, email, classificação, inscrição, telefone/celular, endereço, estado, observações, acesso cross-tenant negado, LEITOR 403 e rollback de um lote após conflito no banco. Backend recompilado e empacotado após a correção (**25,7 s**).
- Playwright direcionado em DEV, seis casos em uma única execução — **6/6 aprovados em 30,8 s**. Cobriu os nove modelos e os dois tipos habilitados; persistência/consulta de fornecedor real; tipo/documento duplicado/compatibilidade/email/CEP inválidos sem POST; regras de Serviços; cancelamento sem POST; e gravação, consulta e duplicidade de Serviços. Após acrescentar as validações de UF, tipo e classificação, os dois casos de Fornecedores passaram novamente em **11,9 s**; a rejeição local cobre email, CEP, CPF/CNPJ, pessoa, UF e classificação.
- Na primeira rodada, o fornecedor foi persistido, mas o E2E usava um seletor de busca de uma tela antiga e expirou após 45 s. O snapshot confirmou o registro na lista; o seletor foi atualizado para `Pesquisar fornecedores` e o E2E passou. Rodadas separadas perderam o processo Angular depois de um timeout; a repetição final iniciou DEV e rodou Playwright no mesmo processo e passou 6/6. Nenhuma evidência de senha/token foi exposta.
- Reteste responsivo/Axe após ampliar o modelo: `importacoes-centro.spec.ts --grep 'abre Importações, pesquisa os modelos'` — **1/1 aprovado em 6,9 s**; Fornecedores selecionado, zero overflow em 320/768/1440 px e zero violações Axe A/AA.
- Registros sintéticos de Serviços e Fornecedores permanecem no tenant QA DEV; não foram apagados. O Playwright auth state e credenciais seguem ignorados e fora do commit.

## Retomada — 04/12/2026: integração de Plano de Contas

- Branch `neritech/master`, base `81d2653d` (incremento anterior já publicado). A verificação DEV confirmou PostgreSQL 16.16 autenticado em `127.0.0.1:5434/nerisys`, `SELECT 1`, 30 migrations até V385. O primeiro health check encontrou backend parado; `start.sh --codex-cloud --saas-only` inicializou backend (27 s) e Angular (51 s), sem alterar/recriar o banco. Os serviços responderam saudáveis. Não foram usados HML/PRD.
- Backend (execução final após ampliar as regras cobertas): `mvn -Dtest=PlanoContaImportacaoIntegrationTest test` — **1/1 aprovado**; teste levou 36,7 s e Maven 1m02s, com PostgreSQL 16.16/Testcontainers. O teste autentica ADMIN de dois tenants e LEITOR; importa filha antes do pai; confere ordem, vínculo, nível, tipo, natureza, aceita lançamento e `criado_por`; duplicidade já persistida, duplicidade no arquivo, conta filha sem pai e natureza divergente retornam 400, sem deixar linhas parciais; LEITOR recebe 403 e o segundo tenant lista zero contas. Nenhuma migration foi necessária.
- O primeiro resultado de teste falhou porque a asserção procurou `$.importados`, enquanto a API usa o envelope `{data, message, code, timestamp, errors}`. A segunda execução revelou a mesma suposição na listagem (`$.totalElements`). As asserções foram alinhadas ao envelope real (`$.data.importados`/`$.data.totalElements`); a execução seguinte passou, e a versão final ampliada também passou. São correções no teste, sem mudança de contrato ou ocultação de falha de produto.
- Backend empacotado para execução DEV por `mvn -Dmaven.test.skip=true package` — sucesso em 22,1 s. `NG_BUILD_MAX_WORKERS=1 ng build --configuration development` — sucesso em 94,7 s. Avisos Sass `@import` e metadados antigos de `baseline-browser-mapping` persistiram sem erro de build.
- Playwright DEV rodado com o mesmo startup validado e o mesmo processo de comando, focando mudanças e pontos de integração compartilhados: `--grep 'seleciona e valida localmente|persiste fornecedor com os campos|valida máscara, natureza|importa contas pai e filha|pode cancelar a confirmação|confirma, persiste e rejeita duplicidade'` — **6/6 aprovados em 32,8 s**. Cobriu habilitação exclusiva dos três modelos integrados, persistência de fornecedor (regressão compartilhada), máscara/natureza/código duplicado sem POST, importação real de pai/filha fora de ordem e resultado, cancelamento sem POST em Serviços e persistência/duplicidade em Serviços.
- O teste Playwright que importa Plano de Contas confirmou HTTP 201, retorno real de duas contas e mensagem de sucesso na interface. Os registros de QA criados em DEV permanecem no banco; nenhuma limpeza foi feita.
- Uma tentativa adicional de startup encontrou a porta 4200 ocupada sem poder confirmar PID/configuração e preservou todos os processos. A inspeção posterior encontrou as portas livres; o startup oficial seguido do Playwright no mesmo comando concluiu com sucesso. Não se encerrou processo alheio.
- Reavaliada a importação de OS: o CSV representa histórico por item com estados passados, valores agregados e identificadores legados; `/v1/ordens-servico/importacao` recebe `OrdemServicoRequest` para abrir atendimento atual, com ids de cliente/veículo/status, e limite 50. O contrato não é lossless e usar essa rota não homologaria o CSV; permaneceu desabilitada. A análise de Financeiro, Clientes, Veículos, Peças e NCM segue pendente.
- A matriz mantém **7/11 APROVADOS, 4/11 REPROVADOS, 0/11 BLOQUEADOS**: IM-05 e IM-10 agora citam o novo caso; IM-06/07 continuam reprovados pois falta política/resultados por linha e seis dos nove modelos não persistem; IM-08/09 continuam sem API de histórico/ciclo. Não há homologação integral.
