# Auditoria de eficiência — Gerenciar Clientes

**Registro:** 02/12/2026 UTC
**Branch:** `neritech/master`
**HEAD observado antes desta auditoria:** `3a5451ad`
**Commit de código publicado após o reteste:** `3ecd6399` (`fix(clientes): verify CRUD drawers across themes`).
**Estado:** homologação parcial; nenhuma aprovação integral presumida.

## Progresso confirmado

- A matriz contém 227 controles: 160 registrados como exercitados em 01/12, 60 exercitados em 02/12 e 7 parcialmente validados em 02/12. Todas as 227 linhas mantêm pendência explícita; a aprovação integral é **0/227**. A suíte aprovada, sozinha, não conclui esses controles.
- A última regressão completa registrada nesta retomada executou 20 testes (autenticação real + 19 cenários): **18 passaram e 2 falharam**. As falhas eram contraste insuficiente no título do drawer de criação de contato (2,9:1) e no cabeçalho de anexos (3,12:1), no tema claro.
- No reteste direcionado seguinte, os scans de contato e anexos passaram em claro e escuro. O scan de endereço encontrou três títulos de seção (3,08:1) e opções de escolha (4,42:1) abaixo de 4,5:1 no tema claro; o scan escuro passou. Os dois seletores foram ajustados e o foco final confirmou criação e edição de endereço também nos dois temas.
- A tentativa intermediária não chegou aos cenários da tela: o setup real de autenticação recebeu `ERR_CONNECTION_REFUSED` em `127.0.0.1:4200/auth/login`, porque o script reutilizou um processo Angular não gerenciado que encerrou. Com a porta livre, o bootstrap DEV pelos scripts existentes e o reteste focado passaram.
- O último relatório JSON agora corresponde ao reteste focado aprovado: 3 testes, 3 aprovados, 0 falhos, 0 ignorados, 0 instáveis; duração de 72 segundos.
- O checkpoint anterior registra 21/21 testes unitários Angular. A lógica TypeScript não mudou neste lote, então esse resultado foi reutilizado; não houve nova execução unitária.
- Permanecem fora do lote e pendentes: ampliar a auditoria WCAG para outros estados e controles e completar os demais controles da matriz. A regressão completa fica reservada ao marco final, após os lotes restantes.

## Causas da execução excessivamente longa

1. O protocolo antigo mandava “continuar enquanto houver atividade viável” e avançar imediatamente por todos os controles, sem um critério de pausa por sessão. Aplicado a 227 controles e 42 seções, incentivava trabalho serial sem checkpoint de encerramento.
2. O ciclo da seção 39 pedia regressão depois de cada erro, enquanto as seções 41–42 e a Skill repetiam “continuar” e a ordem integral de execução. Isso tornava ambíguo quando bastava um teste direcionado e quando a suíte completa era necessária; também não limitava tentativas para a mesma causa.
3. `scripts/dev/test.sh --codex-cloud` força `DEV_ENV_FILE=/dev/null`. Uma tentativa preparatória omitiu `dev_ensure_codex_postgres`, que reexporta as variáveis necessárias, e terminou antes do Playwright com erro de configuração; nenhum teste ou dado foi alterado nessa tentativa.
4. `scripts/dev/test.sh` chama o bootstrap dos serviços. O log do Angular registra compilação de aproximadamente 54 segundos; nesta retomada, um processo Angular sem PID gerenciado foi reutilizado e depois deixou a porta 4200 indisponível. Isso causou uma tentativa de autenticação Playwright sem execução de produto e nova preparação de ambiente.
5. O relatório JSON do Playwright é sobrescrito a cada execução. Sem um registro de rodada por SHA/escopo, uma falha de inicialização substitui o resumo local da rodada anterior, exigindo consulta aos logs e ao checkpoint para reconstruir o histórico.

Não houve duplicação de cenários CRUD: as varreduras axe foram adicionadas aos cenários existentes. Nesta retomada, a suíte completa foi executada uma vez; as demais execuções foram focadas em contatos, endereços e anexos após mudanças de contraste. O custo desnecessário veio principalmente da inicialização repetida e da reutilização de um processo Angular fora do controle do script.

## Eficiência incorporada à Skill v1.2

- Teste direcionado após cada correção; testes relacionados em seguida; suíte completa somente em marco de lote pertinente e na validação final.
- Até três tentativas consecutivas para a mesma causa raiz; depois, registrar bloqueio e seguir controles independentes.
- Reutilização explícita de evidências somente quando código, configuração, dados/fixtures, ambiente e escopo permanecerem iguais.
- Checkpoint ao fechar lote ou mudar de ambiente, com próximo controle e comando de retomada; sem repetir a análise da tela na retomada.
- Escopo limitado ao alvo e às dependências necessárias; removida a ordem final duplicada que repetia a metodologia inteira.
- Os 42 títulos da metodologia foram preservados; a matriz e o critério de 100% continuam intactos.

## Retomada recomendada

1. Continuar nos controles pendentes da matriz em lotes, sem repetir a análise inicial.
2. Reutilizar as evidências dos testes e dados que não mudaram; executar testes direcionados após cada correção.
3. Executar a regressão completa uma vez no marco final, depois de estabilizar os controles restantes.
4. Se uma mesma causa atingir três tentativas sem solução, registrar o bloqueio e avançar apenas nos controles independentes executáveis.

## Integridade do workspace

As alterações funcionais e de teste permanecem preservadas no checkout. Os arquivos gerados preexistentes `Backoffice/next-env.d.ts`, `PortalCliente/next-env.d.ts`, `landpage/next-env.d.ts` e `Backoffice/tsconfig.tsbuildinfo` não foram editados nem incluídos nesta auditoria.
