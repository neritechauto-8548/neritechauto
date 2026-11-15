# Gestão de Pátio — comparação visual e validação

Data da execução: 13/11/2026. Escopo confirmado: Prompt Mestre V4 — Gestão do Pátio. Ambiente local autorizado, sem commit.

## Ambiente e migração

- Backend Spring `prod` local, frontend `http://localhost:4200`, PostgreSQL `jdbc:postgresql://localhost:5434/nerisys`, PostgreSQL 15.4, schema `public`.
- Usuária autenticada vinculada à empresa 12 (NERITECH AUTO), perfil ADMIN.
- Flyway V367 aplicada e validada; histórico atualizado. V367 cria tabelas de atividades, situações, diários, observações, serviços, mídias e eventos com isolamento por empresa.
- Testes unitários de pátio: 17/17 aprovados (`PatioServiceTest`, `PatioTimerServiceTest`, `PatioAlertServiceTest`, `PatioAdjustmentServiceTest`). Build de desenvolvimento Angular aprovado antes do ajuste de camada; rebuild HMR do CSS posterior também concluiu sem erro.

## Evidência funcional autenticada

- CREATE via formulário real com massa `TESTE_MVP_`, leitura do detalhe e confirmação persistida no PostgreSQL através da API conectada ao datasource local.
- UPDATE via formulário; leitura autenticada posterior confirmou observação atualizada, estado `CANCELADA`, versão 2 após cancelamento. Não houve erro JavaScript.
- Serviços e observações foram criados em teste autenticado anterior; notas e serviços retornaram HTTP 200. Cancelamento é soft-delete, com histórico e registros associados preservados.
- Visões Lista, Calendário e Diário abriram autenticadas. Calendário mostrou escala mensal e evento de entrada. Capturas em `evidencias/`.
- Corrigida camada global dos toasts: em viewports baixos, o toast de sucesso interceptava o clique no rodapé do drawer. `.p-toast` agora fica abaixo do overlay CDK.
- Uma requisição de foto de funcionário retornou HTTP 400; outra para a mesma foto retornou 200 sem o parâmetro de cache. Sem erro de runtime, mas a falha de carregamento intermitente precisa de correção separada.

## Comparações visuais individuais

1. REF-001 Kanban (`01 - Gestão Patio .png` ↔ `REF-001-kanban.png`): dados e agrupamento por status aparecem. Diferenças observadas: navegação lateral e breadcrumb da referência não aparecem; botão verde e controles de filtros compactos foram substituídos por cabeçalho, filtros expandido e botão azul; densidade e cartão divergem.
2. REF-002 Lista (`01.1 - Gestão Patio .png` ↔ `REF-002-lista.png`): campos principais existem, mas a captura tem uma linha sintética, tabela mais simples e não apresenta seleção, responsáveis, duração/progresso e densidade de oito linhas da referência. Diferença de contagem também decorre dos dados locais.
3. REF-003 Calendário (`01.2 - Gestão Patio.png` ↔ `REF-003-calendario.png`): mês/grade e eventos foram reproduzidos. A referência usa outubro/2026, seletor de período em botões, tabs Criação/Entrada/Entrega e visual compacto; a captura atual usa novembro/2026, dropdowns e cabeçalho de filtros. O mês de diferença é dinâmico; os controles são divergência de implementação.
4. REF-004 Diário (`01.6 - Gestão Patio.png` ↔ `REF-004-diario.png`): a captura atual tem situação padrão e atividade sintética, enquanto a referência mostra estado vazio de configuração. A divergência de dados foi causada pela massa autorizada; os filtros e composição de controles também não correspondem à referência.

As quatro comparações registram diferenças reais. Os demais 29 arquivos do inventário não têm ainda captura equivalente e comparação individual nesta execução; por isso o gate visual geral permanece pendente.

## Pendências de escopo

- Filtros por situação/funcionário no Diário, reordenação de situações e popover navegável de eventos excedentes.
- Timer de serviço integrado ao novo drawer, upload de arquivo real e preview multimídia validados em navegador.
- CRUD inline de cliente/veículo, confirmação de geração de OS e testes negativos de tenant/permissões.
- Reproduzir e comparar individualmente as 33 referências, ajustar divergências visuais e então executar a regressão final.

**Status: PARCIAL — não declarar “100% validado no escopo” enquanto pendências e gate visual permanecerem.**

## Verificação após correção visual/camada

- Playwright autenticado: pesquisa `PEY2642` retornou 1 atividade; escalas Dia, Semana, Mês e Ano renderizaram respectivamente 1, 1, 1 e 1 contêiner correto; modo Entrega enviou `tipoData=ENTREGA` com HTTP 200; Diário ofereceu 2 registros; modal de situações abriu; nenhum erro JavaScript.
- Após o ajuste de z-index, o drawer mediu 980×592 (viewport 1368×592) e o ponto central do botão “Editar atividade” atingiu o próprio botão. A evidência atualizada é `evidencias/REF-001-drawer-detalhe.png`.
- Build completo Angular de desenvolvimento após o ajuste: concluído, bundle inicial 7,15 MB. Aviso não bloqueante: base de dados `baseline-browser-mapping` desatualizada.
