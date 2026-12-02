# Evidência da rodada v1.3 — Gerenciar Clientes

**Data:** 02/12/2026 (UTC)
**Branch:** `neritech/master`
**HEAD antes das mudanças locais:** `90a546e4`
**Ambiente:** DEV Codex Cloud; PostgreSQL 16.16 `127.0.0.1:5434/nerisys`; Spring Boot :8080; Angular :4200; Chromium; autenticação real.

## Ambiente e integridade

- PostgreSQL respondeu `SELECT 1`; banco e schema `public` confirmados.
- Flyway validou **30 migrations**, versão **V385**, sem migrations pendentes.
- Não houve recriação do banco nem alteração de migrations.
- Início medido na rodada final: backend **28 s**, Angular **55 s**, health checks **1 s**, `start.sh` **85 s**.
- `scripts/dev/test.sh --start` executou a suíte no mesmo processo de inicialização. Os scripts reaproveitam serviços DEV saudáveis e encerram com limite uma tentativa de reuso sem health; nenhum processo externo foi encerrado.

## Resultados efetivamente executados

| Verificação | Resultado | Duração observada |
|---|---:|---:|
| Angular focado: mapeamento de permissões e guards de clientes/veículos | 14/14 | 26,85 s |
| Build Maven do backend (`-DskipTests package`) | BUILD SUCCESS; compilou os fontes alterados | 14,4 s |
| Playwright DEV `tests/04-clientes` — regressão completa | 20/20; 1 setup de autenticação + 19 cenários; 0 falhas, skips ou instabilidades | suíte 339,93 s; execução com startup 425 s |
| Playwright focado após incluir asserções de CSV/anexos no perfil somente leitura | 2/2; setup real + cenário de permissões; 0 falhas, skips ou instabilidades | suíte 62,53 s; execução com startup 146 s |
| Sintaxe dos scripts DEV e whitespace | `bash -n` e `git diff --check` passaram | menos de 1 s |

A regressão de 20/20 ocorreu antes da última ampliação de asserções do teste de permissões. A ampliação posterior alterou somente o teste, não o código de produto, e foi validada no foco 2/2. O teste Playwright consolidado cobre as mesmas rotas de Clientes; por isso a regressão não foi repetida apenas para reexecutar asserções do mesmo fluxo.

## Correções comprovadas

- Permissões do catálogo para veículos e categorias agora são mapeadas às permissões do Angular e aplicadas em rotas, controles e endpoints específicos.
- Grupos reais de QA verificaram separadamente visualização/criação/edição/exclusão de clientes, veículos e categorias. Foram conferidos os status HTTP, a visibilidade dos controles, a atribuição de categoria e o tenant.
- Perfil somente leitura consulta clientes e anexos, não recebe ações de criar/importar CSV/alterar categorias/anexos e recebe 403 ao tentar gravar/excluir anexos ou alterar dados. Perfis sem a permissão correspondente foram negados.
- A interface oferecia `#343A40` como cor inicial de categoria, mas o backend não aceitava esse valor. A paleta de validação do serviço foi alinhada à paleta apresentada na tela; criação real de categoria pela interface passou.
- O teste de veículo gerava uma placa Mercosul inválida; o fixture passou a gerar uma placa que respeita o formato brasileiro validado pela API.
- A exclusão do cliente de permissão era bloqueada corretamente enquanto um veículo de fixture permanecia vinculado. O teste agora remove o veículo administrativo após concluir os controles de veículo e antes de testar exclusão do cliente.
- `start.sh` passou a rejeitar PID zumbi e a limitar a espera por health de um serviço gerenciado anterior a 5 s; se estiver sem porta/health, solicita encerramento controlado somente ao processo DEV registrado e inicia o serviço novamente. Uma porta ocupada com resposta inesperada permanece preservada e bloqueia o início.

## Limpeza e dados

- Um par de fixtures sintéticas antigas (cliente 2557 e veículo 149) foi verificado pelos marcadores exatos e removido pela API DEV autenticada.
- Após os testes, consultas PostgreSQL retornaram zero para prefixo `QA Perfil Clientes`, prefixo `Categoria Perfil` e IDs antigos 149/151/152 e 2557/2559/2560.
- A limpeza automática dos novos testes passou; nenhum cliente, categoria ou veículo QA da rodada permaneceu.
- Credenciais e sessão ficaram nos caminhos privados/ignorados do DEV; nenhum segredo foi incluído nesta evidência.

## Artefatos relacionados

- Teste de permissões: `FrontEnd/tests/04-clientes/gerenciar-clientes/permissoes.spec.ts`.
- Testes unitários Angular: `FrontEnd/src/app/core/bootstrap/startup-permissions.spec.ts`, `FrontEnd/src/app/routes/cliente/cliente.routes.spec.ts`, `FrontEnd/src/app/routes/veiculo/veiculo.routes.spec.ts`.
- Relatórios Playwright temporários: `FrontEnd/test-results/` (sobrescritos por execução e não versionados); registros históricos e imagens sanitizadas permanecem em `qa-referencias/clientes/evidencias/`.
- Build backend: `backend/target/saas-0.0.1-SNAPSHOT.jar` (artefato de build, não versionado).

## Limitação atual

Esta rodada **não conclui WCAG 2.2 AA**. A evidência Axe/teclado/reflow existente é parcial; falta revisão integral de contraste e alvos, leitor de tela e zoom real de 400%. O controle `A11Y-CLI-01` permanece `PENDENTE`; nenhuma aprovação parcial foi apresentada como integral.

## Continuidade direcionada de acessibilidade — 02/12/2026 UTC

- O helper Axe compartilhado agora habilita explicitamente `target-size`, regra WCAG 2.2 que Axe-Core desativa por padrão; as varreduras existentes mantiveram as tags WCAG 2.0/2.1 A/AA e WCAG 2.2 AA.
- O cenário existente de listagem/drawer passou **2/2** (setup de autenticação real + cenário). Acrescentou viewport 320 × 256 CSS px — largura equivalente a 400% em viewport base 1280 px — sem overflow horizontal e com a ação final do formulário alcançável. As quatro análises Axe (listagem/drawer × tema claro/escuro) passaram.
- O cenário existente de CRUD de contato/endereço passou **2/2** (login + cenário), duração de cenário 40,3 s. Criação/edição dos dois tipos de drawer passou Axe nos temas claro e escuro: oito análises.
- O cenário existente de anexos passou **2/2** (login + cenário), duração de cenário 21,1 s. Anexos vazio/preenchido passou Axe nos dois temas: quatro análises. Startup integrado: backend 28 s, Angular 55 s, health 1 s; suíte 33 s; total reportado pelo runner 118 s.
- Total novo: 16 análises Axe sem violações nos sete estados descritos, com `target-size` ativo. Não houve mudança de código de produto; a regressão 20/20 anterior continua válida para produto e não foi repetida.
- Uma tentativa anterior de anexos recebeu `ECONNREFUSED` na consulta final do bloco `finally`, depois do fluxo, e não conta como aprovada. O teste havia deixado um cliente sintético (`id=2643`, nome com prefixo `Cliente anexos QA`) e um documento (`id=179`). Após conferência exata dos marcadores, a fixture e o documento foram removidos em transação no PostgreSQL DEV; consultas retornaram zero. A tentativa seguinte pelo runner integrado passou 2/2.
- O `start.sh` classificava incorretamente o readiness real do backend, que tem envelope `{data:{status:"UP"}}`. O parser agora aceita o envelope e também o formato sem envelope. A inicialização não aplica migrations pendentes nem recria o banco.

### Limite remanescente

320 × 256 CSS px comprova reflow correspondente à largura de 400%; não é uma medição de zoom de navegador real. O executor atual não tem `DISPLAY`/Wayland, Orca, Speech Dispatcher ou eSpeak. Portanto, avaliação com leitor de tela real, zoom assistido e revisão manual de estados ainda não cobertos permanecem pendentes em `A11Y-CLI-01`; o status e o parecer não foram elevados.
