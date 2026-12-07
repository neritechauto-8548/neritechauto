# CT-PAT-032 — Fluxo mobile com login real

**Data:** 07/12/2026  
**Resultado:** APROVADO  
**Escopo:** jornada mobile do histórico de entrega e download do comprovante

## Critério de aceitação

Em viewport mobile, o cliente deve autenticar-se pelo Portal real, abrir o histórico do veículo autorizado, visualizar a entrega física e baixar seu comprovante pelo BFF sem overflow horizontal nem resposta simulada.

## Evidência Playwright

`PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou **1/1**, sem falhas, com PostgreSQL 16.16/Testcontainers, backend Spring Boot, Next.js e Chromium; método 106,4 s, Maven 1 min 55 s. Flyway executou no banco efêmero até V394.

O teste abriu um contexto Chromium com viewport de 390 × 844, emulação mobile, toque e escala de dispositivo 2. A cliente de QA entrou pela tela de login com credenciais reais da fixture; em seguida, abriu o histórico autenticado. O heading de entrega e o link do comprovante ficaram visíveis, e `document`/`body` não excederam a largura do viewport. O teste tocou no link, aguardou o evento de download e validou assinatura `%PDF-`, tamanho superior a 1 KB e nome `comprovante-entrega-<evento>.pdf`.

Captura mobile inspecionada: `ui/portal-ct-pat-032-mobile-entrega.png`. O cabeçalho usa uma faixa de navegação horizontal própria para toque; a página e os cartões do histórico não causam rolagem horizontal do documento.

## Ambiente e integridade

O cenário usou apenas dados sintéticos e PostgreSQL Testcontainers descartável. Nenhum dado foi gravado em DEV persistente, HML ou PRD. As capturas preexistentes foram restauradas ao baseline anterior ao smoke; apenas a nova captura CT-PAT-032 foi mantida.

## Situação após o controle

CT-PAT-032 aprovado. A matriz registra **121/168 critérios aplicáveis aprovados, 46 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). A homologação integral continua **NO-GO**. Próximo controle: CT-AGD-001 — pedido de agendamento por turno sem reserva.
