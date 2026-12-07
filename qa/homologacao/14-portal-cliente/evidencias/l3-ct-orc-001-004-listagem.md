# CT-ORC-001, CT-ORC-002 e CT-ORC-004 — listagem e escopo de orçamentos

- Data: 2026-12-07 UTC; branch `neritech/master`.
- Integração direcionada: `JAVA_HOME=/workspace/neritechauto-homologacao/.dev/tools/openjdk21/usr/lib/jvm/java-21-openjdk-amd64 bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#orcamentosExigemVinculoAtivoOcultamRascunhosEIsolamClientes'`.
- Resultado: 1 teste PostgreSQL/Testcontainers, 0 falhas, 0 erros, 0 ignorados; classe 38,53 s. Duas oficinas, dois clientes, credenciais externas reais, duas propostas publicadas e um rascunho.
- Navegador real: `JAVA_HOME=/workspace/neritechauto-homologacao/.dev/tools/openjdk21/usr/lib/jvm/java-21-openjdk-amd64 bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout'`.
- Resultado: 1 teste Playwright/Chromium, 0 falhas, 0 erros, 0 ignorados; Maven 58,843 s. Build de produção Next isolado aprovado. PostgreSQL Testcontainers até V388; nenhum dado ou migration foi aplicado ao DEV persistente.

## Resultados

- **CT-ORC-001:** rascunho da oficina A ficou ausente da resposta do Portal; a contagem só incluiu a proposta publicada.
- **CT-ORC-002:** orçamento enviado apareceu na lista autenticada e no detalhe do Chromium, com veículo, placa, status, item, quantidade, preço e totais.
- **CT-ORC-004:** oficina A recebeu 404 ao consultar o ID da proposta da oficina B; as listas de A e B retornaram exclusivamente seus próprios registros.
- A resposta omite token/hash, documento, IP e senha; `Cache-Control: no-store` é aplicado. A rota exige sessão Portal e vínculo selecionado revalidado no backend.

Capturas: [veículos autenticados](ui/portal-auth-real.png) e [orçamento no Portal](ui/portal-orcamentos-real.png).

## Limites preservados na matriz

**CT-ORC-003 permanece pendente:** ainda não foram testados filtro e paginação com múltiplas páginas. A implementação atual lê a proposta comercial vigente e não fornece revisão de negócio/histórico versionado, termos de pagamento nem decisão autenticada por sessão. Portanto esta evidência não aprova critérios de revisão, decisão, autoria, comprovante, expiração por revisão ou mudanças que exijam nova autorização; esses controles permanecem independentes e pendentes.
