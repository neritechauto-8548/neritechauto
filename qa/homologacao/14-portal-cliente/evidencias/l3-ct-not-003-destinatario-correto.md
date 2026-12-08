# CT-NOT-003 — destinatário do aviso de segurança

- **Data:** 08/12/2026 UTC.
- **Critério:** aviso de alteração de e-mail é entregue ao endereço anterior, enquanto o novo endereço só aparece como informação do corpo da mensagem.
- **Evidência funcional reutilizada:** `l2-ct-id-025-aviso-email-anterior.md` já exercitou a alteração pela API real, destinou o aviso ao e-mail anterior, confirmou o novo endereço no conteúdo, descartou token e recebeu aceite pelo SMTP local. A implementação do dispatcher e o método de teste daquele cenário não foram alterados.
- **Regressão relevante:** `bash scripts/dev/test-backend.sh '-Dtest=PortalOutboxDispatcherIntegrationTest'` passou **3/3** (0 falhas/erros/ignorados), Maven 38,553 s; PostgreSQL 16.16/Testcontainers, Flyway V401. A execução cobriu envio/destinatário, retry após recusa SMTP transitória e disponibilidade apenas após commit.
- **Resultado:** destinatário ligado ao digest do endereço anterior recebeu exatamente uma mensagem no servidor local; conteúdo informou o novo endereço e não revelou token. Este controle não afirma entrega a caixa postal externa.
- **Dados/ambiente:** endereços `example.invalid` gerados pelo teste; SMTP de loopback descartável; banco efêmero. DEV persistente, HML e PRD não foram modificados nem acessados.
