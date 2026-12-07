# CT-PAT-022 — mídia interna negada ao Portal

- **Status:** APROVADO.
- **Critério:** mídia marcada `INTERNO` pode ser listada/baixada por usuário interno autorizado; credencial Portal não pode baixar o arquivo, e a projeção/tela Portal não pode expor nome nem caminho de armazenamento.
- **API/DB:** `PortalConviteIntegrationTest#midiaInternaDoPatioNaoPodeSerAcessadaPeloPortal` passou 1/1 em PostgreSQL 16.16/Testcontainers, Flyway V394; método 39,26 s, Maven 47,797 s. ADMIN carregou e baixou imagem sintética; credencial Portal recebeu resposta 4xx; histórico do Portal não incluiu nome, visibilidade nem caminho. O fixture foi removido no `finally`.
- **E2E autenticado:** `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou 1/1 com Next.js, Chromium e backend Spring Boot real; método 94,56 s, Maven 98 s. Na tela `/veiculos/{id}`, o cliente viu somente a chegada confirmada; BFF omitiu nome/caminho; GET direto à rota interna de mídia respondeu 403.
- **Evidência visual:** `evidencias/ui/portal-ct-pat-022-midias-internas-nao-expostas.png`, captura do histórico autenticado inspecionada. Os artefatos anteriores do E2E foram restaurados; somente a nova captura foi mantida.
- **Ambiente:** PostgreSQL efêmero Testcontainers e build isolado do Portal; sem escrita persistente em DEV/HML/PRD.
