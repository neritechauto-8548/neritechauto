# Evidência L1-C — aceite, revogação e ciclo de vínculo

- **Data:** 07/12/2026 UTC.
- **Comando:** `bash scripts/dev/test-backend.sh -Dtest=PortalConviteIntegrationTest`.
- **Resultado:** 3 testes passaram, 0 falhas e 0 erros; Flyway validou e aplicou V387/V388 no PostgreSQL efêmero Testcontainers.
- **Cobertura:** conta existente aceita convites apenas quando o e-mail autenticado coincide; tentativa por outra conta recebe 403 e não consome o convite; múltiplas oficinas são associadas à mesma conta; revogar A deixa B ativa e listada; novo acesso após revogação exige nova autorização e cria outro vínculo pendente; revogação de convite pendente grava o estado e a validação posterior retorna 410.
- **CT aprovados neste lote:** CT-ID-008, CT-ID-015 e CT-ID-017.
- **Limite:** ainda não há endpoints de consulta de dados das sete telas protegidos por vínculo. Por isso CT-ID-016 (suspensão bloqueia dados) permanece pendente, mesmo com o estado de suspensão modelado.
- **Ambiente:** nenhuma migration foi aplicada ao banco DEV; nenhum e-mail real foi enviado.
