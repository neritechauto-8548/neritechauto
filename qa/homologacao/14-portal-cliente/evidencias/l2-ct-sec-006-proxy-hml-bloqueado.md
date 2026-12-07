# Evidência de bloqueio — CT-SEC-006: proxy HML preserva controles

- **Data:** 07/12/2026 UTC.
- **Branch/base:** `neritech/master`, commit publicado `dff32bc7`.
- **Objetivo:** verificar se o proxy usado em HML preserva os controles do Portal.
- **Critério:** comprovar no ambiente de HML que o proxy preserva Origin/Fetch Metadata, cookies HttpOnly, respostas `no-store` e o roteamento exclusivo ao backend autorizado.
- **Verificação disponível:** `PortalCliente/next.config.ts` não declara proxy nem rewrite HML. `PortalCliente/.env.example` documenta `PORTAL_BACKEND_URL` local para desenvolvimento; `PortalCliente/lib/server.ts` faz encaminhamento server-side a esse endereço e exige HTTPS fora de localhost. Não foi encontrada configuração de proxy HML no repositório examinado.
- **Bloqueio:** este workspace não oferece configuração nem endpoint HML verificável. As instruções de continuidade restringem a execução ao ambiente DEV e vedam alteração/acesso a HML/PRD. O backend Testcontainers e o Next isolado demonstram os controles do BFF em DEV, mas não demonstram comportamento de proxy HML.
- **Execução:** nenhum acesso ou request a HML/PRD foi feito. Nenhum teste foi inventado para cobrir o proxy ausente.
- **Resultado:** `BLOQUEADO`, critério aplicável ainda não verificado. Para desbloquear, disponibilizar configuração e endpoint proxy HML em um escopo que autorize seu teste; então conferir os mesmos vetores de origem/cookie/cache usando fixture sintética e sem mutar PRD.
- **Matriz:** **82/168 critérios aplicáveis aprovados, 85 pendentes, 1 bloqueado, 2 não aplicáveis, 0 reprovados** (170 controles canônicos). O Portal permanece NO-GO integral.
- **Próximo controle independente:** CT-QA-001 — migrations em banco limpo, executável com PostgreSQL efêmero de DEV/Testcontainers.
