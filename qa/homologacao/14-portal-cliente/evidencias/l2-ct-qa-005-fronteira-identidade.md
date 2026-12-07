# Evidência L2 — CT-QA-005: regressão da fronteira Portal/SaaS/Backoffice

- **Data:** 07/12/2026 UTC.
- **Branch/base:** `neritech/master`, checkout `fea546c5`.
- **Escopo objetivo:** regressão de autenticação e separação entre os três contextos que compartilham o backend; não é uma suíte de regressão completa do sistema.
- **Critério de aceitação:** credencial Portal recebe 403 em API SaaS e JWT interno recebe 401 na sessão Portal; JWT interno permanece autorizado no SaaS (200); login SaaS funciona e trocar o tenant no cabeçalho é negado; token Backoffice conserva sua claim/identidade próprias e rejeita um JWT SaaS.
- **SaaS e Backoffice — execução atual:** `bash scripts/dev/test-backend.sh '-Dtest=AuthenticationFlowIntegrationTest,BackofficeTokenServiceTest'` — 5 testes, 0 falhas, 0 erros, 0 ignorados. PostgreSQL 16.16/Testcontainers e Flyway V390; login/isolamento SaaS 3/3 passaram; token Backoffice 2/2 passaram. Flyway 3,040 s; Spring 27,468 s; classe de integração 37,86 s; testes de token 0,353 s; Maven 41,975 s.
- **Portal↔SaaS — evidência integrada reutilizada:** `evidencias/l1-ct-id-003-separacao-identidades.md` e execução Playwright `dff32bc7` registrada em `evidencias/l2-ct-sec-003-csrf-bff.md`. O E2E usa login real no Portal, mesma identidade de e-mail nos dois contextos e verifica Portal→SaaS 403, SaaS→Portal 401 e SaaS→SaaS 200. Após `dff32bc7` não houve alteração em código de autenticação/segurança do Portal, SaaS ou Backoffice; por isso a evidência permanece válida, sem repetir o E2E de cerca de 2 minutos.
- **Ambiente:** DEV/Testcontainers com banco PostgreSQL efêmero. Nenhum acesso a HML/PRD.
- **Seções aplicáveis:** 01–07 (escopo e rastreabilidade); 19–23 e 25 (autenticação, API, segurança e tenant); 36–42 (Playwright, teste direcionado, fixtures, reuso, evidências, checkpoint e parecer).
- **Não aplicáveis neste controle:** 08–18 (jornadas de negócio fora da autenticação); 24 (matriz de permissões funcionais não é critério desta fronteira de identidade); 26–35 (LGPD, apresentação, formulários, acessibilidade, performance, integrações externas e relatórios não alteram o critério).
- **Status:** CT-QA-005 `APROVADO` para esta regressão de identidade. Isso não representa execução da regressão completa SaaS/Backoffice.
- **Próximo controle executável:** CT-QA-006 — teclado, zoom e mobile.
