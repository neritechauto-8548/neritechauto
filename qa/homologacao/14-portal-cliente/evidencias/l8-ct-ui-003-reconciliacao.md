# L8 — CT-UI-003: limpeza da UI na troca de oficina

- **Data:** 08/12/2026 UTC.
- **Controle:** `CT-UI-003`; status `APROVADO` por evidência aprovada e rastreável já existente.
- **Base publicada:** `neritech/master` em `2877a5da`.
- **Objetivo e aceitação objetiva:** enquanto o POST autenticado para a oficina B estiver pendente, conteúdo da oficina A deve sair da UI; após a confirmação de B, devem aparecer somente os dados de B. O resumo do Início deve refletir o vínculo ativo, e a seleção em outra aba não pode alterar o estado da aba A.

## Reuso de evidência e inspeção de mudança

Este controle é a mesma condição já aprovada por `CT-ISO-006` e expandida por `CT-PROJ-002`; repetir a mesma jornada não aumentaria a cobertura.

- `evidencias/l2-ct-iso-006-troca-oficina.md` documenta a seleção B retida no BFF, a remoção dos cartões/título/placa A do DOM, a apresentação exclusiva da oficina B após liberar a resposta e a resposta isolada do BFF. Resultado aprovado no teste `playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` (PostgreSQL Testcontainers/Flyway V390).
- `evidencias/l3-ct-proj-002-isolamento-oficinas.md` ampliou a prova para o resumo do Início (A=1/B=2), retorno de B para A, lista exclusiva por vínculo e independência entre duas abas. Mesmo teste autenticado aprovado 1/1, 95,70 s no método / 1 min 45 s Maven, PostgreSQL 16.16/Testcontainers e Flyway V400.
- Capturas revisadas: `portal-troca-oficina-contexto-limpo.png` (área de conteúdo vazia durante a seleção) e `portal-troca-oficina-oficina-b.png` (somente veículos sintéticos B).
- Comparei com o commit que registrou a prova multi-oficina: o trecho de seleção `trocarOficina` no shell e as asserções Playwright de transição/abas são idênticos. Alterações posteriores no shell adicionaram ícones, tema e skip link; não mudaram seleção, limpeza ou restauração de contexto. A correção L7 foi somente a repetição de busca em Veículos e também não afeta a troca.
- PostgreSQL/Playwright são históricos reusados dos relatórios aprovados; nenhuma execução nova foi contabilizada. Evidências pertencem ao histórico Git e não dependem das versões de screenshots modificadas no worktree por outras atividades.

## Parecer e métricas

**CT-UI-003 APROVADO.** Os critérios de transição, dados exibidos após a troca, resumo e isolamento entre abas foram demonstrados. O status aprovado é desta condição, não da homologação integral das sete telas.

- Controles: **159/169 aplicáveis aprovados (94,1%)**; 9 pendentes, 1 bloqueado, 2 N/A, 0 reprovados; 171 totais.
- Design System: 8/128 (6,3%); telas integralmente homologadas: 0/7; DEV geral: **NO-GO**. HML/PRD não acessados.
- Próximo controle: `CT-UI-004` — aprovação parcial e conflito HTTP 409.
