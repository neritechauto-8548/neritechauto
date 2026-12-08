# CT-NOT-002 — retry idempotente do outbox

- **Data:** 08/12/2026 (UTC).
- **Comando:** `bash scripts/dev/test-backend.sh '-Dtest=PortalOutboxDispatcherIntegrationTest#retryDeAvisoTransientementeRecusadoEntregaUmaUnicaMensagemComChaveEstavel'`.
- **Resultado:** Surefire 1 teste, 0 falhas/erros/ignorados; execução do método 35,06 s, Maven 40,586 s. PostgreSQL 16.16/Testcontainers; Flyway validou/aplicou 46 migrations até V401 no banco efêmero.
- **Falha transitória:** SMTP local de teste recusou a primeira fase DATA com resposta 451, antes de aceitar mensagem. O dispatcher registrou `PENDENTE`, `tentativas=1` e `SMTP_FALHA`; o contador de mensagens aceitas não mudou.
- **Retry:** apenas no fixture de teste, a próxima tentativa foi tornada elegível imediatamente. O dispatcher aceitou uma mensagem, manteve o mesmo `Message-ID` derivado da chave de idempotência e persistiu `ENVIADA`, `tentativas=2`, sem erro.
- **Não duplicação:** a terceira chamada do dispatcher não encontrou evento elegível; o total de mensagens aceitas permaneceu exatamente uma acima da baseline.
- **Escopo/segurança:** o SMTP foi um servidor de loopback descartável; nenhuma mensagem real foi enviada. O banco foi efêmero; DEV persistente, HML e PRD permaneceram intactos.
