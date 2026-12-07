# CT-SEC-005 — segredos fora de logs

- Data: 2026-12-07 UTC; branch `neritech/master`; correção sobre `93556091`.
- **Critério:** tokens, credenciais e segredos não aparecem em logs da aplicação.

## Reprodução e causa

- O teste integrado de concorrência executou a rota pública do orçamento com token no caminho. `TenantInterceptor` registrava o URI bruto em INFO/DEBUG; a execução exibiu o token efêmero. O valor observado não foi copiado para evidência versionada.
- A busca por endpoints com token em `@PathVariable` encontrou os links públicos de proposta e inspeção (`/v1/propostas-orcamento/publico/{token}` e `/v1/checklists/inspecoes/publico/{token}`).

## Correção e reteste

- `TenantInterceptor` mantém o URI bruto somente para decisões de roteamento; todas as mensagens de log usam `uriLogavel`, que substitui o token dos dois formatos públicos por `[redacted]`.
- Testes direcionados: `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=false '-Dtest=TenantInterceptorTest#mascaraTokensDeLinksPublicosSomenteNaUriDeLog,PortalConviteIntegrationTest#tokenDoLinkPublicoNaoApareceNosLogsDoInterceptor'`.
- PostgreSQL 16 efêmero via Testcontainers; Flyway aplicou até V390. O reteste passou 2/2, 0 falhas/erros; Maven 42,413 s (classe integrada 36,24 s; unitário 1,293 s). O teste integrado capturou logs INFO/DEBUG durante GET e POST reais pela pipeline Spring: nenhuma mensagem contém o token bruto e ambas contêm a forma mascarada. O unitário verifica os caminhos de proposta e inspeção e garante que rotas sem token permanecem iguais.
- Busca direcionada em chamadas de logger de Portal, segurança, tenancy e envio de e-mail não identificou outro argumento com valor de credencial; as mensagens de `EmailService` registram apenas aceitação do transporte SMTP, sem conteúdo enviado.
- DEV persistente, HML e PRD não foram acessados.

## Resultado

- **Status final: APROVADO.** Esta evidência cobre a exposição em logs do interceptor e os formatos de links públicos identificados; demais controles de segurança permanecem independentes.
