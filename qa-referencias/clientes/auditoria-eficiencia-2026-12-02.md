# Auditoria de eficiência — Gerenciar Clientes (v1.3)

**Data:** 02/12/2026 UTC
**Branch:** `neritech/master`
**HEAD de referência da rodada:** `90a546e4`
**Commit v1.3 publicado:** `d2c449b1`; registro de publicação `ec08edde`, ambos confirmados na branch remota.
**Estado:** homologação DEV parcial; sem aprovação integral presumida.

## Causas identificadas

1. O comando de continuidade (“seguir enquanto houver atividade viável”) não tinha limite de sessão nem condição objetiva de pausa. Aplicado a 42 seções tratadas como etapas e 227 controles, incentivava execução serial e sem marco de conclusão.
2. A matriz anterior misturava histórico de execução e status. “Exercitado/Parcialmente validado” e qualquer texto de pendência mantinham todas as linhas pendentes, embora muitas evidências já comprovassem o critério básico. Isso produziu 0/227 aprovações sem demonstrar que todos os critérios haviam falhado.
3. A regressão completa era repetida depois de correções isoladas. O critério para ampliar testes não distinguia alteração local de risco transversal; resultados JSON sobrescritos também exigiam reconstrução manual do histórico.
4. O startup repetido custava cerca de 80–87 s por ciclo (backend 27–29 s, Angular 53–57 s), mesmo sem alterações na infraestrutura. O health checker do `start.sh` lia apenas `status` na raiz, mas a API DEV devolve `{ data: { status: "UP" } }`; assim, um backend saudável era classificado como incompatível no reaproveitamento. O parser agora aceita o envelope real e o formato direto.
5. Uma tentativa usou um serviço DEV cujo processo encerrou durante a limpeza do teste. O cenário registrou `ECONNREFUSED`; a fixture identificada por ID/nome foi removida do PostgreSQL e o teste passou no runner integrado. A falha de infraestrutura não foi contada como aprovação nem como defeito de produto.

O tempo total aproximado de 20 horas não pode ser atribuído com exatidão por atividade pelos registros antigos. As evidências disponíveis apontam para a combinação de método sem limite, reexecução de regressões, startup e recuperação de resultados; não há telemetria histórica suficiente para repartir horas com precisão.

## Reavaliação da matriz

- Os **227 controles históricos** eram 225 bindings/ações visíveis e dois transversais. Foram preservados os IDs e avaliados objetivo, critério e evidência. As 12 famílias que repetiam binding têm contexto, rótulo ou interação próprios; não foram mantidas como clones artificiais.
- Categorias e veículos usam permissões de catálogo, rotas e operações independentes. A matriz foi ajustada para **229 controles** com `PERM-CAT-01` e `PERM-VEI-01`, sem inflar o percentual por duplicação.
- Resultado normativo atual: **228 APROVADO, 1 PENDENTE, 0 REPROVADO, 0 BLOQUEADO e 0 NÃO APLICÁVEL**. Os critérios dos controles da matriz são aplicáveis à tela. Seções de conhecimento fora do escopo foram justificadas no checkpoint e não entram no denominador.
- Os 228 controles aprovados têm evidência individual. `A11Y-CLI-01` permanece pendente porque ainda exige revisão assistiva/manual completa; uma aprovação de Axe ou de viewport isolada não substitui esses critérios.

## Eficiência incorporada à Skill v1.3

- As 42 seções permanecem como catálogo; a execução segue cinco etapas e seleciona critérios por relação direta com a tela.
- Cada controle tem objetivo, aceitação verificável, esperado/observado, evidência e status independente.
- Testes direcionados vêm primeiro; regressão completa fica para mudança transversal ou marco final. Evidências anteriores só são reutilizadas quando código, configuração, fixture, ambiente e critério continuam equivalentes.
- Até três tentativas consecutivas por causa raiz; depois, registro do bloqueio e avanço pelos controles independentes.
- Scripts verificam PostgreSQL, Flyway, processo, configuração e health antes de reutilizar. Não recriam o banco e não encerram processos de portas incompatíveis.
- Tempos são registrados por atividade. O comando DEV de teste usa startup apenas quando necessário e aceita execução focada.
- Há uma única skill principal (`$neritech-auto`), versionada 1.3. A metodologia atende SaaS, Portal do Cliente, Landing Page, Backoffice, Backend e Banco de Dados. Notion e Trello não foram consultados.

## Evidências e tempos confirmados

- PostgreSQL DEV 16.16 respondeu `SELECT 1`; Flyway: 30 migrations até V385, sem pendências. Banco não recriado; HML/PRD não acessados.
- Playwright final da rodada anterior: `tests/04-clientes` **20/20** (setup real + 19 cenários), 339,93 s de suíte, 425 s com startup. Código de produto não mudou depois desse run.
- Após habilitar a regra Axe `target-size` antes desativada por padrão: acessibilidade listagem/drawer **2/2**; CRUD de contato/endereço **2/2**; anexos **2/2**. São 16 análises Axe nos estados citados e nos temas claro/escuro; o cenário de reflow inclui 320 × 256 CSS px, equivalente à largura de 400% de 1280 px. Playwright não simula um leitor de tela real.
- Inicialização final dos anexos: backend 28 s, Angular 55 s, checks 1 s; suíte focada 33 s. Testes Java e Angular de domínio registrados na evidência v1.3 permanecem válidos porque as alterações novas foram nos testes Playwright/scripts, sem mudança de lógica backend ou unitária.
- `bash -n` e `git diff --check` são controles de validação do lote antes do commit.

## Pendência e próximo marco

`A11Y-CLI-01` é o único controle pendente. Falta revisão manual com leitor de tela e verificação de zoom real/assistido, além de confirmar os estados e contrastes que não são cobertos pelos fluxos Axe já executados. O ambiente atual não tem display nem Orca/espeak; isso limita a revisão manual neste executor. A viewport de 320 × 256 CSS px foi aprovada, mas não será descrita como zoom real. Até completar essa evidência, o parecer permanece **PARCIAL / NO-GO para homologação integral ou HML**.

Esta atualização parcial foi registrada e publicada em `d2c449b1`, sem convertê-la em GO. A retomada fica restrita à auditoria manual/assistiva de `A11Y-CLI-01`; depois, execute a regressão final uma vez e publique um checkpoint novo com o parecer atualizado. Não repetir os controles concluídos sem alteração relacionada.

## Integridade do workspace

As alterações legítimas de código, testes, matriz e evidências permanecem no checkout. Arquivos Next.js gerados (`Backoffice/next-env.d.ts`, `PortalCliente/next-env.d.ts`, `landpage/next-env.d.ts` e `Backoffice/tsconfig.tsbuildinfo`) foram excluídos do commit.
