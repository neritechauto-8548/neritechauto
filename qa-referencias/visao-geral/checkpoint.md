# Checkpoint — Visão Geral

**Status:** PARCIAL — NÃO VALIDADO. Não declarar 100% enquanto pendentes os gates visuais e funcionais descritos abaixo.

## Referências
- Pasta: `C:\Users\alexa\OneDrive\Documentos\sistemas telas\Ultracar NeriTech\ultra new\04 - Visao geral`.
- Inventariadas: 43 imagens PNG, com caminhos e SHA-256 em `inventario.csv`; PDFs: 0.
- Análise visual de referência registrada na sessão: 43/43; não foi feita comparação 1:1 de todas.
- Estados exercitados/capturados: dashboard autenticado, drawer de componentes, configuração do componente, modelos prontos e confirmação.
- Captura equivalente a 1272x425: `evidencias/10-dashboard-ref-1272x425.png`. Foram corrigidas ordem dos KPIs, moldura duplicada, espaçamentos do cabeçalho e cores das linhas financeiras. Permanecem diferenças de dados dinâmicos e elementos do shell.
- Matriz contém 12 requisitos (R01–R12) e linhas individuais para as 43 imagens. Cada requisito permanece com status explícito.

## Banco e Flyway
- Perfil local autorizado: `prod`.
- Datasource efetivo confirmado nos logs do processo Spring: `jdbc:postgresql://localhost:5434/nerisys`, PostgreSQL 15.4, schema `public`.
- Flyway validou 347 migrações; versão atual 367, sem pendências. Nenhuma migration era necessária para esta alteração da Visão Geral.
- Escopo autenticado confirmado antes das escritas: usuário 14, empresa 12.
- A configuração pessoal usa `dashboard_componentes_usuario` e o endpoint deriva usuário/empresa da sessão/tenant.
- Consulta direta, read-only, por `psql`: uma linha em `dashboard_componentes_usuario` para (12,14), configuração com 813 bytes, sem marcador `TESTE_MVP_` após a restauração.

## Implementação e correções
- O serviço Angular agora preserva todas as propriedades presentes da configuração e clona arrays sem serializar propriedades `undefined`.
- Indicadores são renderizados na ordem selecionada, com cartões próprios e estrutura visual ajustada.
- Drawer usa overlay global/CDK; remoção de componente usa confirmação global.
- Métricas não homologadas continuam marcadas como indisponíveis; filtros de domínio que não estão ligados a consultas reais não podem ser considerados concluídos.

## Testes e evidências
- Maven direcionado: `DashboardServiceTest` + `DashboardConfiguracaoControllerTest`, 6/6 aprovados.
- Angular direcionado: `dashboard.spec.ts` + `dashboard-preferences.service.spec.ts`, 10/10 aprovados após correção da ordem dos indicadores.
- Build Angular após ajustes finais de template/SCSS: aprovado; avisos de orçamento SCSS em outras telas (cliente e profile) permanecem.
- Playwright autenticado real, resultado mais recente: PASS. CREATE/READ/UPDATE/DELETE da preferência, leitura após reload, restauração do layout original, sem erros JavaScript; largura 320/768/1440 sem overflow.
- Evidências em `evidencias/`; teste reproduzível em `playwright-autenticado.mjs`.
- Dados sintéticos `TESTE_MVP_` foram criados pela interface na configuração pessoal, alterados, consultados e removidos/restaurados; nenhuma massa de domínio financeiro foi criada.

## Pendências concretas
1. Comparar visualmente cada uma das 43 referências com estado equivalente do navegador e registrar diferenças/resultado por imagem.
2. Integrar ou justificar formalmente os filtros de domínio (empresa, situação/tipo OS, seguradora, conta bancária etc.); opções armazenadas não comprovam filtragem operacional.
3. Validar com massa de domínio financeira sintética a consulta dos cinco indicadores do widget financeiro e os valores de OS.
4. Inspecionar teclado/foco e demais estados de validação no drawer/editor.
5. O build pós-ajustes está aprovado; permanecem as pendências visuais e de filtros/massa de domínio.

**Próximo passo:** comparar individualmente as referências pendentes e completar a integração dos filtros/indicadores com massa de domínio de teste.
