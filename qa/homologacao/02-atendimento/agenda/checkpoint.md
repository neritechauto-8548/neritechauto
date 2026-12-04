# Homologação — Agenda

## Estado atual — 04/12/2026

- Alvo: Calendário da Oficina, rota `/agendamento/calendario`.
- Branch: `neritech/master`. Base desta retomada: `13333363`.
- Commit de implementação e evidências: `96ae817b3fee0bbdaf91cc91c994d8042b8151cf`, publicado e verificado em `origin/neritech/master`.
- Parecer: **homologada integralmente no escopo DEV**. Matriz: 15 de 15 controles aplicáveis aprovados (100%); não há controles pendentes, reprovados ou bloqueados.
- Catálogo de 42 seções: 39 aplicáveis e 3 não aplicáveis. Seções 10 (CPF/CNPJ/documentos), 34 (integrações externas) e 35 (relatórios/exportação) estão justificadas em `aplicabilidade-42-secoes.csv`.
- Escopo cobre calendário, filtros, eventos e detalhes, navegação para edição/OS, cancelamento, estados da tela, autorização, tenant, persistência, responsividade e teclado. Cadastro completo, OS e outros módulos não foram homologados como telas independentes.

## Contrato atual do menu

Agenda aparece em Atendimento como link ativo, sem rótulo “Em breve”, para perfis com `GERAL_AGENDAMENTO_VISUALIZAR` ou `ADMIN`. Boletos bancários e Conciliação bancária continuam placeholders “Em breve”. O menu estático e o fallback mantêm esse comportamento. O componente lateral renderiza Agenda como link navegável; a rota e a API continuam protegidas pela autenticação e permissão já existentes.

## Implementações validadas

- O calendário usa tenant da sessão, sem IDs fixos, e um endpoint de projeção tenant-scoped que retorna apenas os campos da agenda necessários à tela.
- Cancelamento passou a ser lógico: `PATCH /v1/agendamentos/{id}/cancelamento`, preservando a linha com status `CANCELADO`, usando trava de calendário, isolamento por empresa e rejeição de estados não canceláveis. O endpoint DELETE existente continua separado.
- Atualizar consulta novamente. A tela apresenta carregamento, vazio, retry e mensagem operacional no toast global, com ação de retry acessível.
- Chamadas auxiliares desnecessárias a listas de clientes e mecânicos foram removidas. O responsável alocado ou preferido vem na projeção.
- Eventos são botões operáveis por teclado. Modais e controles têm rótulos/estado acessíveis e o detalhe cabe em 320, 768 e 1440 px.
- Edição e cancelamento exigem permissão de edição; nova OS mantém sua autorização existente.

## Evidência final no DEV

- PostgreSQL 16.16 em `127.0.0.1:5434/nerisys`, `SELECT 1` e autenticação confirmados. Flyway: 30 migrations, versão V385, sem pendências.
- Angular/Karma direcionado: **7/7 aprovados**, Chrome Headless 154; comando, duração e escopo em `evidencias/execucao-final.md`.
- Navegação lateral/menu: **8/8 aprovados** no reteste incremental em Chrome Headless 154, incluindo Agenda ativa e os dois placeholders bancários.
- Backend direcionado: **5/5 aprovados**, com PostgreSQL Testcontainers no profile `test`, incluindo os três status canceláveis.
- Playwright DEV com login pelo formulário real: **2/2 aprovados**, zero flakiness. O cenário integrado cria cliente/agendamento no PostgreSQL DEV, valida projeção e isolamento, testa atualização, teclado, detalhe, dimensões, cancelamento e leitura posterior. Erro 503 e estado vazio são injetados somente para verificar os estados da interface.
- Consulta SQL pós-teste: `agenda_qa_clientes=0` e `agenda_qa_agendamentos=0`.
- Capturas atualizadas: `evidencias/agenda-320.png`, `agenda-768.png` e `agenda-1440.png`.
- Não foi executada regressão completa do sistema: o diff ficou restrito ao fluxo da Agenda e a cobertura direcionada cobriu o endpoint, o componente e a jornada real relacionada.

## Eficiência e retentativas

- O primeiro reteste apontou que `/agendamento/calendario` estava ausente do registro de rotas confirmadas usado pelo fallback, que por isso marcava o link como indisponível. A rota já existia e continuou protegida; após registrá-la no fallback, o reteste passou 8/8.

- Inicialização final dos serviços DEV: 85 s (backend 26 s, Angular 57 s, PostgreSQL/health sem migrations pendentes). A jornada Playwright levou 24 s.
- Um primeiro teste do toast encontrou seletor ambíguo, pois toast e cartão de retry têm o papel `alert`; o seletor foi restringido ao cartão com o botão “Tentar novamente” e a jornada passou.
- Uma execução intermediária não encontrou processo confirmado na porta 4200; nenhuma sessão foi encerrada. O script DEV idempotente retomou a inicialização e a execução seguinte passou.
- Karma requer `CHROME_BIN=/usr/bin/chromium` neste executor. O navegador já instalado foi reutilizado, sem instalação ou mudança de dependências.
- Um teste de navegação inicialmente esperava preservar o horário ao trocar período; a Agenda normaliza o período para meia-noite. A expectativa foi corrigida sem alteração da funcionalidade e os 7 testes passaram.

## Git e retomada

As alterações de implementação, testes e evidências desta trilha estão limitadas à Agenda, aos placeholders do menu financeiro e à matriz/checkpoint global; os arquivos fora do escopo que já estavam modificados no workspace foram preservados e excluídos do commit. A matriz detalhada é `matriz-agenda.csv`. Não há controles técnicos pendentes nesta entrega.
