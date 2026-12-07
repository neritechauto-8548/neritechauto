# CT-SEC-005 — segredos fora de logs (reprodução inicial)

- Data: 2026-12-07 UTC; branch `neritech/master`.
- Execução: requisições reais concorrentes ao backend Spring Boot no teste `PortalConviteIntegrationTest#corridaEntrePortalELegadoPersisteUmaUnicaDecisaoEficaz`, via PostgreSQL efêmero Testcontainers.
- **Critério:** tokens, credenciais e segredos não aparecem em logs da aplicação.
- **Resultado observado:** `TenantInterceptor` registra `HttpServletRequest.getRequestURI()` em INFO/DEBUG (linhas 37–44 e 61–72). A rota pública de resposta do orçamento recebe o token no caminho; a saída de log da execução exibiu esse valor efêmero. A consulta do token armazenado foi hash-only; a evidência não reproduz o token observado.
- **Status inicial:** `REPROVADO`. Corrigir o log do caminho e acrescentar reteste que capture o logger para provar a ausência do valor bruto antes de aprovar.
- **Limite:** esta evidência cobre exposição em logs do caminho de resposta pública do orçamento. Ela não aprova outros vetores de logging ou CTs de segurança.
