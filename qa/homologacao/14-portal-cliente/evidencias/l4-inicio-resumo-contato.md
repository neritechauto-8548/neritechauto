# L4 — Início: resumos, contato e revisão visual

- **Data:** 08/12/2026
- **Branch / checkout-base:** `neritech/master`, `e28a319a` (alterações deste lote ainda não commitadas no momento do teste).
- **Ambiente:** DEV isolado; backend Spring Boot de teste, PostgreSQL 16.16 em Testcontainers, Flyway até V402, Next.js em produção local e Chromium real.
- **Dados:** fixture sintética `PW-PREFERENCIAS`; telefone sintético `+55 11 99999-0000`. Sem dados de HML/PRD.
- **Requisito oficial:** `RF-PORT-INI-001` — saudação, veículo, serviço, próximos agendamentos, orçamentos pendentes, último serviço, atalhos e contato.

## Alterações

- Início passou a consultar em paralelo os endpoints BFF autenticados de veículos, compromissos, serviços em andamento e orçamentos aguardando resposta. Erros por cartão são indicados sem fabricar contagens; `401` redireciona para login.
- A tela apresenta resumo do próximo compromisso, andamento atual, orçamento aguardando resposta e quatro atalhos para as telas correspondentes.
- O contato da oficina usa somente o telefone que a sessão já expõe para o vínculo ativo. O link `tel:` só é criado quando o número contém formato permitido e de 8 a 15 dígitos.
- Corrigido o contraste do número de veículos no tema escuro.
- Filtros de Orçamentos usam tokens de superfície, borda, texto, placeholder e foco nos dois temas. Antes, o campo e o seletor permaneciam brancos no tema escuro.

## Matriz do requisito Início

| Cláusula do requisito | Estado | Evidência |
|---|---|---|
| Saudação | Implementada | Captura autenticada e tela Início |
| Veículo / quantidade vinculada | Implementada | UI comparada à resposta BFF autenticada |
| Serviço | Implementada como serviço em andamento | UI comparada à resposta BFF autenticada |
| Próximo agendamento | Implementado | UI comparada aos compromissos autorizados |
| Orçamentos pendentes | Implementado | UI comparada à listagem BFF filtrada |
| Atalhos | Implementados (veículos, agendamentos, serviços e orçamentos) | Playwright valida os quatro destinos |
| Contato disponível | Implementado | Sessão da oficina ativa, número sintético e destino `tel:` validados |
| Último serviço | **Pendente** | Não há rota/contrato BFF de histórico de serviços concluídos; `/servicos/andamentos` só retorna itens em andamento. Não inferido nem substituído por dados fictícios. |

Cobertura do conteúdo de `RF-PORT-INI-001`: **7/8 cláusulas (87,5%)**. Isso não aprova o requisito inteiro. Por consequência, a contagem conservadora de requisitos integralmente demonstrados cai de 36/40 para **35/40 (87,5%)** e, incluindo RNF, de 36/44 para **35/44 (79,5%)**. Os status CT não são alterados: o objetivo estreito de CT-PROJ-001 continua comprovado; a lacuna do último serviço permanece no nível do requisito.

## Execução e resultados

- `npm run typecheck` — aprovado.
- `npm run build` — aprovado; Next.js 16.4.3 gerou as rotas do Portal.
- `node --check FrontEnd/playwright/portal-preferencias-real-smoke.cjs` — aprovado.
- `git diff --check` — aprovado para os quatro arquivos de código/teste deste lote.
- `bash scripts/dev/test-backend.sh -Dportal.playwright.enabled=true '-Dtest=PortalConviteIntegrationTest#playwrightClienteAlteraPreferenciaOperacionalComAutenticacaoReal'` — **1/1**, 0 falhas/erros/ignorados; método 49,39 s; Maven 53,082 s.
- O E2E usou convite/ativação/login reais no backend de teste, leu os quatro resumos a partir das APIs autenticadas, conferiu os quatro atalhos, verificou sessão/vínculo/telefone e `href=tel:`, calculou contraste do cartão de contato em claro/escuro e verificou os controles de orçamento contra o token de superfície no escuro.
- Flyway validou 47 migrations e aplicou até V402 no PostgreSQL efêmero.
- A jornada percorreu as sete rotas em claro nos viewports 320/768/1440, sem overflow horizontal, e em escuro em 1440; percorreu navegação por teclado/foco visível a 1440. Isso é evidência parcial e não completa CT-UI-006/007/008.

## Revisão das capturas

Foram geradas 15 capturas sanitizadas do Chromium: login claro; as sete rotas em claro; as sete rotas em escuro. Capturas mais relevantes revisadas individualmente:

- `evidencias/ui/portal-screen-inicio-light-1440.png`
- `evidencias/ui/portal-screen-inicio-dark-1440.png`
- `evidencias/ui/portal-screen-orcamentos-dark-1440.png`

As capturas mostram seis cards no Início e legibilidade do valor de veículos nos dois temas. O filtro escuro de Orçamentos foi revisto depois da correção. Estados sem registros refletem o fixture, não ausência de mensagens de estado. Capturas não provam todos os estados, overlays, zoom, leitor de tela ou critérios visuais do Design System.

## Escopo e decisão

- CT-PROJ-001 permanece `APROVADO`, pois seu critério individual (contagem de veículos igual à lista autorizada) foi validado; evidência nova é complementar.
- CT-UI-007 permanece `PENDENTE`; contraste novo cobre somente controles/card citados, não todas as telas e estados.
- Design System permanece 8/128 (6,3%); o lote corrige tokenização visual, sem declarar aprovação ampla DS.
- Nenhuma alteração de backend de produção, migration ou banco persistente; sem teste em HML/PRD.
- **Parecer do Portal:** NO-GO integral; 0/7 telas plenamente homologadas.
