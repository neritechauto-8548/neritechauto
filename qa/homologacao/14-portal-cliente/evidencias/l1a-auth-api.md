# Evidência L1-A — autenticação e revogação de sessão

- **Data:** 07/12/2026 UTC.
- **Escopo:** endpoints de login/sessão/logout da API dedicada do Portal; PostgreSQL 16 efêmero Testcontainers.
- **Comando:** `bash scripts/dev/test-backend.sh -Dtest=PortalAuthIntegrationTest`.
- **Resultado:** 3 testes passaram, 0 falhas e 0 erros. O Flyway aplicou a migração V387 no banco efêmero; banco DEV permaneceu na V386.
- **Verificações cobertas:** frase-senha preserva espaços; login gera credencial opaca e salva somente SHA-256; campos de sessão não incluem senha ou credencial; a sessão retorna os dados permitidos; logout grava `revogada_em` e a mesma credencial passa a receber 401; senha incorreta retorna 401 e contadores de e-mail/IP permanecem gravados mesmo após a resposta.
- **CT homologado:** CT-ID-027, pois a prova exigida é API + persistência e a sessão revogada não autoriza a consulta seguinte.
- **CT ainda pendentes:** login geral, tentativa de conta inativa, integração E2E com Playwright, bloqueio após o limite, convite/ativação, recuperação e isolamento. A prova MockMvc não conta como E2E.
- **Limites:** nenhuma conta, sessão ou e-mail real foi criado/enviado no DEV. O token exibido pelo corpo de resposta nos logs de teste pertence ao PostgreSQL efêmero e não deve ser reutilizado.
