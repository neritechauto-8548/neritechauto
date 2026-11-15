# Checkpoint — Gestão de Pátio

Atualizado em 13/11/2026. Escopo confirmado pelo usuário: Prompt Mestre V4, Gestão do Pátio. Branch `master`; não houve commit.

## Referências

- Diretório: `C:\Users\alexa\OneDrive\Documentos\sistemas telas\Ultracar NeriTech\ultra new\05 - Gestao Patio`.
- Inventário: 33 PNGs; 0 PDFs. Lista em `inventario.csv`.
- Imagens analisadas nesta retomada: `01 - Gestão Patio .png`, `01.1 - Gestão Patio .png`, `01.2 - Gestão Patio.png` e `01.6 - Gestão Patio.png`; comparações descritas em `relatorio-validacao.md`.
- Capturas Playwright em `evidencias/`: REF-001 Kanban/drawer, REF-002 Lista, REF-003 Calendário, REF-004 Diário/configurações.

## Implementação e migração

- Rota principal `/patio` usa `PatioWorkspaceComponent`; operação legada permanece em `/patio/operacao`.
- Arquivos centrais: `FrontEnd/src/app/routes/patio/patio-workspace.{ts,html,scss}`, `patio.service.ts`, `PatioAtividadeController`, `PatioAtividadeService`, `PatioMidiaService`.
- Flyway V367 aplicada em PostgreSQL 15.4 (`localhost:5434/nerisys`, schema `public`); usuária autenticada pertence à empresa 12 NERITECH AUTO.
- Ajustado z-index global do toast para abaixo do overlay CDK; edição/cancelamento autenticados repetidos depois da alteração.

## Testes aprovados

- Testes Java de Pátio: 17/17.
- Build Angular `ng build --configuration development` após o ajuste de estilos: passou.
- Playwright autenticado: CRUD sintético; API de leitura após cancelamento confirmou estado `CANCELADA`, versão 2 e atualização da observação; pesquisa filtrou 1 registro; escalas Dia/Semana/Mês/Ano renderizadas; entrega enviou `tipoData=ENTREGA`; modal de situações abriu; zero erros JavaScript.
- Drawer em viewport 1368×592: pane 980×592, alinhado ao topo; hit-test do botão inferior “Editar atividade” correto após correção.

## Pendências — status parcial

- 29 das 33 imagens ainda precisam de reprodução/captura/comparação individual.
- Há diferenças visuais nas quatro comparações já feitas.
- Faltam filtros por funcionário/situação do Diário, reordenação de situações e popover funcional para “+N”.
- Falta integrar timers ao novo drawer; validar upload/preview de mídia; exercitar criação de cliente/veículo e opção de gerar OS.
- Falta teste negativo de isolamento multiempresa e da matriz de permissões.
- Uma chamada para foto de funcionário teve HTTP 400 intermitente, embora outra chamada subsequente retornasse 200.

## Próximo passo concreto

Implementar as lacunas funcionais e visuais; depois reproduzir individualmente as 33 referências no navegador, atualizar a matriz PAT-001…PAT-012 e executar a regressão de backend, frontend, PostgreSQL e Playwright. Não declarar 100% enquanto qualquer gate estiver pendente.
