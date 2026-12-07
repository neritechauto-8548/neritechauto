# Evidência L2 — CT-QA-004: unicidade de decisão concorrente

- **Data:** 07/12/2026 UTC.
- **Branch/base da evidência:** `neritech/master`, teste direcionado executado no checkout `49e86d6e`.
- **Objetivo:** confirmar que corridas para responder à mesma revisão deixam uma única decisão eficaz.
- **Critério de aceitação:** em PostgreSQL real, chamadas concorrentes pelo Portal e pelo link legado não podem produzir mais de uma decisão para a revisão; a resposta perdedora deve ser negada como conflito e a persistência/estado final devem corresponder à vencedora.
- **Execução final:** `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=false '-Dtest=PortalConviteIntegrationTest#decisoesPortalConcorrentesGeramUmaDecisaoPersistida+corridaEntrePortalELegadoPersisteUmaUnicaDecisaoEficaz'` — 2 testes, 0 falhas, 0 erros, 0 ignorados; PostgreSQL 16.16/Testcontainers, Flyway V390; classe 39,28 s, Spring 28,959 s, migrations 3,536 s, comando Maven 43,275 s.
- **Resultado observado:** duas decisões Portal simultâneas retornaram HTTP 200/409 e persistiram uma decisão/recibo; Portal e link legado concorrentes produziram uma resposta HTTP 200 e outra 400/409, soma das tabelas de decisão Portal e resposta pública igual a um, estado final `APROVADO` e detalhe consistente.
- **Contexto da repetição:** a evidência anterior `evidencias/l3-ct-orc-023-024-concorrencia.md` cobria os mesmos cenários, mas alterações posteriores em autenticação/helpers do teste tornaram necessária esta verificação direcionada. A rodada atual executou somente esses dois métodos; não repetiu a suíte.
- **Ambiente:** PostgreSQL efêmero de DEV/Testcontainers. Sem acesso a HML/PRD.
- **Seções aplicáveis:** 01–07 (critério individual, checkpoint e rastreabilidade); 18 (transação e concorrência); 20–21 (contrato de API e unicidade PostgreSQL); 37–42 (integração, reuso válido, evidência e homologação).
- **Não aplicáveis neste controle:** 08–17 e 19 (cenários de regra de tela e outras operações não compõem esta corrida); 22–36 (arquitetura geral, perfil, multiempresa entre oficinas, LGPD, apresentação, formulários, responsividade, integrações e documentos não alteram a unicidade por revisão).
- **Status:** CT-QA-004 `APROVADO` com reteste direcionado no código atual.
- **Próximo controle executável:** CT-QA-005 — regressão SaaS/Backoffice.
