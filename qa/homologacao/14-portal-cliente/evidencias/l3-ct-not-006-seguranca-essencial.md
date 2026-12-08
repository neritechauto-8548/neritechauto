# CT-NOT-006 — Comunicações essenciais preservadas

- **Data:** 08/12/2026 UTC.
- **Critério:** desabilitar todas as dez opções operacionais não suprime alertas de segurança e comunicações essenciais.
- **Teste:** `PortalOutboxDispatcherIntegrationTest#alertaDeSegurancaPermaneceAtivoComPreferenciasOperacionaisDesabilitadas`; a classe passou **4/4** em PostgreSQL 16.16/Testcontainers e Flyway V402. O método inseriu as dez preferências operacionais desabilitadas, enfileirou aviso de alteração de e-mail, despachou por SMTP de loopback e confirmou destinatário anterior, endereço novo no conteúdo, ausência de token, outbox `ENVIADA` e preferências ainda desabilitadas.
- **Cobertura de interface:** Playwright real em `PortalConviteIntegrationTest#playwrightClienteAlteraPreferenciaOperacionalComAutenticacaoReal` passou **1/1**. A tela informa que avisos de segurança continuam ativos, oferece exatamente dez opções operacionais e não apresenta uma opção de segurança. Capturas inspecionadas: `ui/portal-preferencias-operacionais-real.png` e `ui/portal-preferencias-operacionais-mobile-390.png`.
- **Resultado:** **APROVADO em DEV.** A entrega comprovada foi ao servidor SMTP local do teste; nenhuma mensagem externa ou e-mail de cliente foi enviado.
- **Referências relacionadas:** CT-NOT-005 continua PENDENTE porque o dispatcher não possui consumidor operacional; essa lacuna não alterou nem suprimiu o caminho independente do alerta essencial.
