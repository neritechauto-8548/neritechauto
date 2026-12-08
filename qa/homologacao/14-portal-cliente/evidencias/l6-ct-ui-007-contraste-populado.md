# L6 — CT-UI-007: contraste em telas preenchidas

- **Data:** 08/12/2026 UTC.
- **Controle:** `CT-UI-007`; status continua `PENDENTE`.
- **Base:** branch `neritech/master`, HEAD `04ffd29b` antes das alterações deste lote.
- **Objetivo:** medir texto visível no Portal autenticado em tema claro/escuro e incluir dados publicados nas telas de Orçamentos e Documentos.

## Achados e correção

O primeiro E2E com uma proposta publicada encontrou dois textos de Orçamentos em `#273642` sobre o cartão escuro Slate (`1,18:1`): título da proposta e total. O estado vazio anterior não expunha esse defeito. Os dois estilos agora usam `--ds-text-primary`, preservando a semântica do tema sem introduzir cor paralela. A verificação final passou.

O fixture foi ampliado com uma proposta sintética publicada por Spring Boot. A mesma autenticação real consultou o orçamento e seu PDF na interface de Documentos. O fluxo não intercepta respostas de negócio nem usa dado persistente de DEV; PostgreSQL 16.16/Testcontainers e Flyway V402 foram usados.

## Método e resultado

- Playwright auditou os nós de texto visíveis nas sete rotas (`/inicio`, `/agendamentos`, `/veiculos`, `/servicos`, `/orcamentos`, `/documentos`, `/conta`) em 1440 px, claro e escuro. Os textos normais precisam atingir 4,5:1; textos grandes, 3:1. O helper rejeita alpha/opacidade não mensuráveis, ignora conteúdo desabilitado/oculto e calcula a cor do fundo composto.
- O cenário incluiu 211 nós de texto visíveis por tema na fixture exercitada; placeholders visíveis foram verificados pelo pseudo-elemento `::placeholder`.
- Orçamentos exigiu exatamente a proposta criada pela fixture, seu status e valor; Documentos exigiu exatamente o PDF publicado e os links Visualizar/Baixar.
- As capturas autenticadas das sete rotas foram revisadas visualmente nas duas preferências. Orçamentos e Documentos mostram a linha publicada no claro/escuro. As demais telas mostram conteúdo sintético, estados vazios ou formulário conforme a fixture.
- Reflow sem overflow a 320/768/1440 px e foco/teclado por rota também foram executados pelo smoke; a cobertura aprovada de toque/reflow da CT-UI-005 continua independente.
- `npm run build` do Portal passou (Next 16.4.3, TypeScript e 42 rotas). Reteste focal `PortalConviteIntegrationTest#playwrightClienteAlteraPreferenciaOperacionalComAutenticacaoReal`: **1 teste, 0 falhas, 0 erros, 0 skips**, 54,86 s no teste / 59,020 s Maven. PostgreSQL 16.16, 47 migrations aplicadas no container até V402.
- A tentativa inicial falhou nos dois pares de contraste acima; uma correção de causa raiz foi aplicada e o reteste passou. `node --check` e `git diff --check` passaram no smoke antes do reteste; nenhuma tentativa interrompida foi contabilizada como aprovada.

## Escopo técnico das 42 seções

Aplicadas neste lote: 01–07 (retomada/escopo/rastreabilidade), 22 (qualidade do frontend), 27–28 (Design System e contraste tipográfico), 31–32 (reflow e acessibilidade), 36–42 (Playwright autenticado, seleção de testes, fixture sintética, correção/reteste, evidências, status/checkpoint e parecer).

Fora do controle deste lote: 08–21 (domínio, CRUD, APIs e persistência não foram alterados; o backend serviu apenas à fixture real), 23–26 (não houve alteração de segurança/permissões/tenant/LGPD), 29–30 (modais/drawers e estados offline/loading/error ficam para os respectivos controles), 33–35 (performance, integrações externas e relatórios). A ausência de cobertura nessas áreas não foi tratada como aprovação.

## Limitações e status

CT-UI-007 continua pendente. O lote não verificou zoom real do navegador a 200%, leitor de tela, `forced-colors`, todos os estados de foco/hover/disabled, diálogos/drawers, telas de detalhe de orçamento/recibo, mídia, nem todos os estados/dados publicados. A tentativa de `Ctrl+Shift+=` em Chromium headless não alterou `devicePixelRatio`, `innerWidth` ou o layout; o executor também não tem `DISPLAY`/`xvfb-run`. Uma largura CSS reduzida não foi registrada como zoom real. Nenhuma conformidade WCAG integral foi declarada.

Capturas reais (1440 px, sessão autenticada; Login somente claro):

| Tela | Claro | Escuro |
|---|---|---|
| Início | [PNG](ui/portal-ct-ui-007-l6-inicio-light-1440.png) | [PNG](ui/portal-ct-ui-007-l6-inicio-dark-1440.png) |
| Agendamentos | [PNG](ui/portal-ct-ui-007-l6-agendamentos-light-1440.png) | [PNG](ui/portal-ct-ui-007-l6-agendamentos-dark-1440.png) |
| Meus veículos | [PNG](ui/portal-ct-ui-007-l6-veiculos-light-1440.png) | [PNG](ui/portal-ct-ui-007-l6-veiculos-dark-1440.png) |
| Meus serviços | [PNG](ui/portal-ct-ui-007-l6-servicos-light-1440.png) | [PNG](ui/portal-ct-ui-007-l6-servicos-dark-1440.png) |
| Orçamentos (publicado) | [PNG](ui/portal-ct-ui-007-l6-orcamentos-light-1440.png) | [PNG](ui/portal-ct-ui-007-l6-orcamentos-dark-1440.png) |
| Documentos (PDF publicado) | [PNG](ui/portal-ct-ui-007-l6-documentos-light-1440.png) | [PNG](ui/portal-ct-ui-007-l6-documentos-dark-1440.png) |
| Minha conta | [PNG](ui/portal-ct-ui-007-l6-conta-light-1440.png) | [PNG](ui/portal-ct-ui-007-l6-conta-dark-1440.png) |
| Login | [PNG](ui/portal-ct-ui-007-l6-login-light-1440.png) | — |

**Próximo controle:** validar estados loading, vazio e falha de conexão das sete rotas em `CT-UI-008`, sem substituir os dados reais da jornada por mocks. Depois retomar zoom/overlays/estados restantes de `CT-UI-007` quando houver um executor que permita zoom nativo real.
