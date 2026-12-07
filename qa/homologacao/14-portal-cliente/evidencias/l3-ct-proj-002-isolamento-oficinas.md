# L3 — CT-PROJ-002: projeções isoladas entre oficinas A/B

- **Data:** 07/12/2026 UTC.
- **Branch/base:** `neritech/master`, checkpoint `73d3aaae` (CT-AGD-012); nenhuma alteração de produção.
- **Objetivo:** verificar se lista de veículos e resumo do Início refletem exclusivamente a oficina selecionada, sem vazamento entre vínculos.
- **Critério de aceitação:** com uma conta autenticada vinculada às oficinas A e B, A apresenta somente seu veículo e contagem 1; B apresenta seus dois veículos e contagem 2; trocar o vínculo atualiza a projeção; durante a troca, a lista antiga fica desmontada; duas abas mantêm seleções independentes.
- **Resultado esperado:** placas e contagens correspondem ao contexto ativo; nenhum veículo de outra oficina aparece na lista; a seleção de uma aba não altera o estado da outra.

## Execução e resultado

- **Playwright com login real:** `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout`, executado por `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout' '-Dportal.playwright.enabled=true'` — **1 teste passou, 0 falhas/erros**, método 95,70 s; Maven 1 min 45 s.
- **PostgreSQL e migrations:** Testcontainers PostgreSQL 16.16 descartável; Flyway validou e aplicou 45 migrations até V400 (2,99 s). Nenhuma escrita persistente em DEV, HML ou PRD.
- **Oficina A:** o Início mostrou `1`; a lista autenticada mostrou `PW12345`, e não mostrou nenhuma das placas sintéticas da oficina B. Consulta final do teste confirmou o veículo persistido sob a empresa/cliente A.
- **Oficina B:** após a troca autenticada, a lista mostrou as duas placas sintéticas da oficina B e não mostrou `PW12345`. O BFF respondeu `total=2`, com exatamente essas duas placas. O Início mudou para `2`; ao selecionar A de novo, voltou a `1`. Consultas PostgreSQL do teste confirmaram os dois veículos sob empresa/cliente B.
- **Transição e abas:** enquanto a resposta de troca estava retida, a lista e seu título foram desmontados. Na segunda aba, a seleção para B não mudou o vínculo, `sessionStorage` ou veículo visível na aba A; depois da resposta, B mostrou os dois veículos e A continuou mostrando apenas o seu.
- **Inspeção visual:** capturas de A, B e da lista limpa durante a troca foram abertas e conferidas. A evidência de B contém duas linhas, ambas da oficina B.
- **Correções no teste:** o título `Agendamentos` passou a usar correspondência exata depois que CT-AGD-012 adicionou outros títulos com esse texto. Na primeira execução deste cenário, placas sintéticas prefixadas (`PWB5`/`PWB52`) tornaram o seletor ambíguo; a segunda placa agora usa prefixo distinto. O reteste final passou.
- **Checagens locais:** `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs` e `git diff --check` nos arquivos textuais deste controle passaram. A verificação global do worktree aponta espaços finais em offsets de um PDF de orçamento já modificado fora deste lote; o arquivo foi preservado e não será incluído.

## Evidências

- `evidencias/ui/portal-abas-concorrentes-oficina-a.png` — oficina A e seu único veículo.
- `evidencias/ui/portal-abas-concorrentes-oficina-b.png` — oficina B com seus dois veículos.
- `evidencias/ui/portal-troca-oficina-contexto-limpo.png` — conteúdo da lista removido durante a troca pendente.
- `evidencias/ui/portal-troca-oficina-oficina-b.png` — lista da oficina B após a troca.
- Reutiliza e retesta os comportamentos descritos em `l2-ct-iso-006-troca-oficina.md` e `l2-ct-iso-007-abas-concorrentes.md`; os controles anteriores permanecem aprovados.

## Aplicabilidade das 42 seções

- **Aplicáveis:** 01–07 (retomada, DEV, escopo, inventário e rastreabilidade); 12 e 14 (seleção e ciclo do contexto); 17–23 e 25–27 (autenticação, vínculos, API, PostgreSQL, isolamento, segurança e privacidade); 30 e 32 (estado de transição e controle acessível); 36–42 (Playwright, fixture sintética, execução, evidência, checkpoint e Git).
- **Não aplicáveis a este controle:** 08–11 e 13 (regras automotivas, campos/CRUD e filtros não definem a projeção por oficina); 15–16 (jornadas de outros módulos); 24 (não houve mudança de permissões); 28–29 (tipografia/formulários não alteram o critério); 31 e 33 (responsividade/desempenho fora deste critério); 34–35 (sem integração externa, relatório ou exportação).

## Homologação

**APROVADO** para CT-PROJ-002. A evidência confirma o isolamento da listagem e do resumo do Início entre os dois vínculos, inclusive durante a troca e em abas simultâneas. Este resultado não homologa integralmente o Portal do Cliente.

- **Matriz:** CT-PROJ-002 `APROVADO`.
- **Próximo controle:** CT-PROJ-003 — veículo atual autorizado.
