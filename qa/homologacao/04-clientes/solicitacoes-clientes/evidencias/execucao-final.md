# Homologação — Solicitações dos clientes

**Data:** 04/12/2026

**Branch:** `neritech/master`
**Parecer:** parcial: 11 de 12 controles aprovados; SC-03 bloqueado por evidência integrada incompleta do vínculo com veículo.

## Ambiente e persistência

- Testes executados exclusivamente no DEV: PostgreSQL `127.0.0.1:5434/nerisys`, PostgreSQL 16.16.
- `SELECT 1` aprovado; 30 migrations Flyway até V385; nenhuma migration pendente. Backend confirmou histórico e checksums no startup.
- API Spring Boot :8080 e Angular :4200 responderam aos health checks. Startup DEV final: 83 s; execução completa do teste Playwright incluindo startup: 98 s.
- As transições confirmada, cancelada e recusada foram relidas pelo endpoint após PATCH; o teste criou massa sintética e executou cleanup no `finally`.

## Testes direcionados

| Alvo | Resultado | Duração |
|---|---:|---:|
| `AgendamentoSolicitacoesServiceTest` | 5 aprovados, 0 falhas | 6,355 s Maven |
| Angular Solicitações + rota | 9 aprovados, 0 falhas | 19,24 s |
| `permission-guard.spec.ts` | 5 aprovados, 0 falhas | 18,00 s |
| `confirmation-dialog.component.spec.ts` | 6 aprovados, 0 falhas | 15,77 s |
| Playwright DEV autenticado | 1 aprovado, 0 falhas; 12,737 s de teste | 98 s incluindo startup |

A suíte completa de regressão não foi executada: as alterações ficaram restritas à tela, à projeção de leitura do agendamento e ao rótulo acessível do diálogo compartilhado; os testes direcionados desses três recortes passaram.

## Controles comprovados

- Sessão administrativa real DEV; consulta autenticada da lista digital com solicitação SITE e APP vinculadas ao tenant.
- Projeção HTTP contém cliente, empresa, número e data; não retorna `observacoesInternas`, mecânico ou valor estimado.
- Busca cobre nome do cliente, placa, serviço, problema e número. A normalização cobre todos os estados do enum.
- Calendário associa as solicitações ao dia local; detalhe expõe dados e observações do cliente sem deslocamento de fuso.
- Confirmação, recusa e cancelamento exigem confirmação. GET posterior ao PATCH retorna o status persistido.
- Sessão com `X-Tenant-Id` divergente recebeu HTTP 403 tanto na leitura quanto na alteração.
- Perfil somente leitura não vê ações; ADMIN vê ações. O guard de rota foi verificado com os testes do guard e da rota.
- Axe não encontrou violações WCAG A/AA nos temas claro e escuro. A lista e o detalhe foram verificados em 320, 768 e 1440 px; abertura do detalhe também foi exercitada por teclado.
- Capturas sem dados de sessão: `lista-{320,768,1440}.png` e `detalhe-{320,768,1440}.png` nesta pasta.

## Bloqueio SC-03

A projeção real foi executada no PostgreSQL com cliente e empresa associados e veículo nulo; os testes unitários verificam a composição do nome do veículo. A tentativa adicional de criar um veículo sintético para comprovar o join real recebeu HTTP 400 porque a placa gerada não seguia o padrão brasileiro (`ABC1234` ou `ABC1D23`). Após três tentativas para essa mesma causa, a execução parou conforme a regra de limite; a ampliação foi retirada da spec para preservar o último teste aprovado. Não há evidência integrada suficiente do join com um veículo persistido, então SC-03 permanece bloqueado; isso não indica um defeito confirmado na tela ou na consulta.

Um primeiro reteste funcional encontrou duas instâncias do diálogo global e foi corrigido removendo a instância local duplicada. Uma execução seguinte deixou o detalhe aberto ao trocar de registro; foi corrigida fechando o modal antes da segunda jornada. A execução final passou após essas correções.

## Retomada

Não repetir os controles aprovados sem alteração relevante. Para desbloquear SC-03, criar e associar um veículo sintético usando placa válida no padrão brasileiro e retestar somente a projeção e a composição do veículo; limpar veículo, agendamentos e cliente ao final. Até essa evidência, a tela não recebe parecer integral.
