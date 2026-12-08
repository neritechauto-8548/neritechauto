# CT-DOC-002 — PDF da versão original publicada

**Status:** APROVADO

**Critério:** o Portal entrega a versão PDF correspondente à revisão publicada, preserva seus bytes após a resposta do cliente e não reconstrói o documento histórico no momento do download.

## Implementação verificada

- A migration V401 cria `propostas_orcamento_documentos`, vinculada à revisão, proposta e empresa por chave estrangeira composta, e armazena MIME, nome, tamanho, SHA-256 e bytes do PDF.
- Ao enviar a proposta, `PropostaOrcamentoService` persiste o snapshot canônico da revisão, gera o PDF a partir desse snapshot e insere o artefato na mesma transação.
- Um trigger do PostgreSQL impede atualização ou exclusão do PDF publicado. A listagem e a rota autenticada do Portal buscam e transmitem esse artefato; a rota não gera um novo PDF.
- O relatório agora mostra o título e acomoda descrições longas de veículo e cliente no cabeçalho sem cortar o conteúdo.

## Execução e evidências

- Comando: `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout' '-Dportal.playwright.enabled=true'`.
- Resultado: **1 teste aprovado, 0 falhas, 0 erros, 0 ignorados**; Playwright autenticado, Spring Boot e PostgreSQL 16/Testcontainers. Flyway aplicou 46 migrations até V401. O método levou 98,20 s e Maven 1 min 41 s.
- Playwright encontrou a revisão publicada e o comprovante da mesma proposta; a rota BFF retornou PDF com `application/pdf`, `attachment` e `no-store`. A jornada também verificou isolamento entre vínculos/oficinas.
- Depois da resposta do cliente, o teste comparou os bytes baixados com o blob no PostgreSQL, recalculou e confirmou o SHA-256 e tentou alterar o documento; o trigger rejeitou a alteração.
- PDF baixado e inspecionado: `ui/portal-ct-doc-002-versao-original.pdf`, PDF 1.5, duas páginas A4, 3.905 bytes, SHA-256 `96d2978df7a4ca35d0da52e18c417fecac108c2a56f7eb01dd579b12fb0839be`. A extração de texto confirmou o cabeçalho completo `PW12345 • Marca Playwright Modelo de teste Versão sintética`; a primeira execução havia revelado corte de texto, corrigido no JRXML e validado no reteste acima.
- Validações focadas: `PortalCliente npm run typecheck`, `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs` e `git diff --check` dos arquivos deste controle passaram.
- Somente o PostgreSQL efêmero Testcontainers foi usado. Nenhum dado foi escrito em DEV persistente, HML ou PRD.

## Escopo e continuidade

Este controle comprova a retenção e entrega da versão publicada. Revisões legadas sem artefato não são reconstruídas no download; esse caso é coberto separadamente pelo CT-DOC-003. A homologação integral do Portal continua NO-GO enquanto houver outros controles aplicáveis pendentes ou bloqueados.
