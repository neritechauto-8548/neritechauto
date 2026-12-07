# Evidência L2 — CT-ISO-012: decisão sem autorização negada

- **Data:** 07/12/2026 UTC.
- **Branch/base:** `neritech/master`, commit publicado `949981f4`; sem alteração de código de produção.
- **Objetivo:** confirmar que um envio de decisão válido não altera um orçamento quando não há sessão Portal autorizada.
- **Critério de aceitação:** para orçamento publicado e payload completo válido, a API direta e o BFF sem sessão retornam HTTP 401; nenhuma decisão ou resposta de item é persistida, e o orçamento continua `ENVIADO`. O cliente autenticado consegue depois decidir normalmente, com uma única decisão persistida.
- **Resultado esperado:** a falta de autenticação interrompe a mutação antes de qualquer gravação; a sessão legítima continua funcional.
- **API direta:** uma chamada sem `Authorization`, mas com vínculo e payload completo de aprovação para os dois itens, recebeu HTTP 401. A consulta posterior ao PostgreSQL encontrou zero linhas em `propostas_orcamento_decisoes_portal`, zero itens fora de `PENDENTE` e proposta ainda `ENVIADO`.
- **BFF sem sessão:** um `APIRequestContext` Playwright independente, sem cookie de sessão, enviou o mesmo payload válido ao endpoint BFF `/api/portal/orcamentos/{id}/decisao`. Recebeu HTTP 401 JSON sem eco do ID do orçamento.
- **Controle positivo após a negação:** a conta Portal autenticada percorreu o fluxo real no Chromium, aprovou os dois itens e recebeu o comprovante. PostgreSQL confirmou exatamente uma decisão e ambos os itens `APROVADO`, mostrando que somente o fluxo autenticado alterou o orçamento.
- **Teste direcionado:** `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'` — **1 teste passou, 0 falhas/erros**, PostgreSQL 16 via Testcontainers; Flyway 9.22.3 aplicou 35 migrations até V390. Suíte Maven: 79,042 s (comando: 1 min 26 s); método: 43,889 s; inicialização Spring: 28,425 s; migrations: 2,925 s. `node --check` e `git diff --check` passaram.
- **Resultado:** CT-ISO-012 `APROVADO`; API, BFF e persistência foram verificados com payload válido tanto antes como depois da autenticação legítima. Nenhuma alteração de produto foi necessária.
- **Seções aplicáveis:** 01–07 (retomada, rastreabilidade e resultado); 17–23 e 25–27 (autenticação, API, autorização, auditoria e persistência); 36–42 (Playwright, banco sintético, validação, evidência, checkpoint e Git).
- **Não aplicáveis neste controle:** 08–16 (cadastros e regras automotivas não autorizam decisão); 24 (papéis internos não concedem autoridade de cliente Portal); 28–35 (apresentação, responsividade, relatórios e documentos não alteram o resultado da autorização de mutação).
- **Matriz:** total **79/168 critérios aplicáveis aprovados, 89 pendentes, 2 não aplicáveis, 0 reprovados e 0 bloqueados** (170 controles canônicos). O Portal permanece NO-GO integral.
- **Próximo controle executável:** CT-SEC-001 — limites de tentativas efetivos.
