# Portal do Cliente 2.0 — diagnóstico de continuidade

**Data:** 08/12/2026 UTC
**Branch:** `neritech/master`
**Base publicada conhecida:** `b84ab38d`; o lote de preferências e evidências deste checkpoint ainda está em validação/publicação. Alterações locais não relacionadas foram preservadas e não entraram neste lote.

## Fórmulas e limites

- Fonte funcional: especificação oficial Portal do Cliente no Notion; Design System: decisões DS-01 a DS-16.1 no Notion. As 11 decisões funcionais, 8 ADRs, 44 RF/RN/RNF, 41 CA e 170 CT foram preservados.
- Cobertura de rastreabilidade: 44/44 requisitos associados à matriz (100.0%).
- Implementação funcional demonstrada: requisitos RF/RN com todos os CT associados `APROVADO` = 36/40 (90.0%). Requisitos plenamente demonstrados, incluindo RNF = 36/44 (81.8%). Isso mede evidência aceita por requisito, não quantidade de linhas implementadas.
- Regras de negócio: RN plenamente demonstradas = 17/19 (89.5%). RNF = 0/4 (0.0%).
- Testes: 153/168 CT aplicáveis `APROVADO` (91.1%).
- Homologação: 0/7 telas integralmente homologadas; nenhum gate completo combina requisitos, regras, testes diretos/cross-cutting e Design System.
- Design System por tela: a matriz considera 16 decisões de interface por tela (DS-15 é governança transversal), 8 unidades (7 telas + interfaces auxiliares), total 128 combinações. DS-09 foi verificado no código e build em 8/8 unidades: 6.3% de controles por tela com aprovação completa. Tokens, tipografia, componentes shadcn/ui e tema já têm implementação parcial, mas não contam como aprovados até verificações completas por tela/estado.

## Indicadores por tela

Ver [matriz-acompanhamento-telas.csv](matriz-acompanhamento-telas.csv). As contagens por tela usam apenas tags D05..D11 explicitamente mapeadas; decisões em faixa (por exemplo D05–11) ficam no total geral e não são redistribuídas artificialmente. Percentuais de implementação são RF/RN completamente aprovados entre os requisitos mapeados ao grupo.

| Tela | Implementação RF/RN | Design System verificado | Regras RN | CT diretos aprovados | Homologação |
| --- | ---: | ---: | ---: | ---: | ---: |
| Início | 100.0% (2/2) | 6.3% (1/16 decisões visuais: DS-09; restante ainda sem aprovação por tela) | N/A | 100.0% (4/4) | 0% (0/1 tela integralmente homologada) |
| Agendamentos | 100.0% (5/5) | 6.3% (1/16 decisões visuais: DS-09; restante ainda sem aprovação por tela) | 100.0% (2/2) | 100.0% (12/12) | 0% (0/1 tela integralmente homologada) |
| Meus veículos | 100.0% (4/4) | 6.3% (1/16 decisões visuais: DS-09; restante ainda sem aprovação por tela) | 100.0% (1/1) | 100.0% (8/8) | 0% (0/1 tela integralmente homologada) |
| Meus serviços | 100.0% (9/9) | 6.3% (1/16 decisões visuais: DS-09; restante ainda sem aprovação por tela) | 100.0% (5/5) | 100.0% (36/36) | 0% (0/1 tela integralmente homologada) |
| Orçamentos | 100.0% (8/8) | 6.3% (1/16 decisões visuais: DS-09; restante ainda sem aprovação por tela) | 100.0% (4/4) | 100.0% (36/36) | 0% (0/1 tela integralmente homologada) |
| Documentos | 100.0% (4/4) | 6.3% (1/16 decisões visuais: DS-09; restante ainda sem aprovação por tela) | 100.0% (2/2) | 100.0% (12/12) | 0% (0/1 tela integralmente homologada) |
| Minha conta | 60.0% (3/5) | 6.3% (1/16 decisões visuais: DS-09; restante ainda sem aprovação por tela) | 50.0% (1/2) | 82.4% (14/17) | 0% (0/1 tela integralmente homologada) |
| Interfaces auxiliares | 100.0% (7/7) | 6.3% (1/16 decisões visuais: DS-09; restante ainda sem aprovação por tela) | 100.0% (3/3) | 100.0% (25/25) | 0% (0/1 tela integralmente homologada) |
| **Consolidado rastreável** | **36/40 = 90.0% RF/RN** | **8/128 = 6.3%** | **17/19 = 89.5%** | **153/168 = 91.1%** | **0/7 = 0%** |

## Estado da matriz de homologação

- **170 controles:** 153 APROVADO, 14 PENDENTE, 1 BLOQUEADO, 2 NÃO APLICÁVEL, 0 REPROVADO.
- Aplicáveis: 168; taxa de aprovação 91.1%.
- Pendências: CT-NOT-005, CT-NOT-007 e CT-NOT-008; CT-UI-001 e CT-UI-003 a CT-UI-008; CT-OPS-001 a CT-OPS-004.
- Bloqueio: CT-SEC-006, proxy HML sem endpoint/configuração verificável no workspace DEV; HML/PRD não foram acessados.
- Não aplicáveis por capacidade/escopo: CT-ISO-002 e CT-ISO-003 (não existe detalhe de veículo aprovado); decisão permanece registrada com justificativa.

## Funcionalidades concluídas e parciais

- **Concluído por evidência funcional direta:** Início 4/4 CT; Agendamentos 12/12; Meus veículos 8/8; Meus serviços 36/36; Orçamentos 36/36; Documentos 12/12 após CT-DOC-007; interfaces auxiliares D01–D04 25/25. Isso não equivale à homologação integral das telas.
- **Parcial:** Minha conta 14/17 CT. Preferências de comunicação agora têm migration, API, BFF e interface, mas CT-NOT-005 segue pendente enquanto nenhum produtor/consumidor operacional consulta as opções. Também permanecem a suíte transversal, adoção do Design System além do DS-09, acessibilidade, estados de tema e testes visuais por tela.
- **Rotas:** o build confirmou a presença estrutural das sete rotas oficiais. Presença de rota não foi usada como percentual de funcionalidade.
- **Defeito corrigido neste lote:** template Jasper do comprovante ocultava título e valor com caixas tipográficas estreitas; tamanho/altura ajustados, e teste direcionado passou.
- **Skill complementar:** a skill local `neritech-design` não está disponível neste executor. A documentação oficial DS do Notion foi consultada e aplicada; essa indisponibilidade não impede o código, mas impede declarar uso da skill local.

## Próximas atividades

1. CT-NOT-002, 003, 004 e 006 aprovados. A nova API/tela de preferências passou integração 3/3 e Playwright autenticado 1/1; CT-NOT-005 segue pendente pela ausência de consumidor operacional.
2. CT-NOT-007 e CT-NOT-008 continuam independentes e pendentes. CT-UI-005 recebeu evidência complementar a 390 px, mas o gate oficial (320/768/1440, navegação mobile e componentes) permanece pendente.
3. CT-UI-001 e CT-UI-003 a CT-UI-008: completar gates cross-screen por teste, modo claro/escuro/sistema, responsividade e acessibilidade.
4. CT-OPS-001 a CT-OPS-004: validar diagnósticos operacionais aplicáveis em DEV.
5. Retomar adoção DS incremental após lote funcional: completar tokens por componentes/telas, testar temas manual e sistema, ícones visualmente, responsividade e WCAG.
6. CT-SEC-006 permanece dependente de configuração HML não presente; não acessar HML/PRD sem configuração aprovada.

## Lacunas funcionais adicionais da revisão oficial

Os percentuais acima medem somente requisitos RF/RN e CT já formalizados nas matrizes. Eles não representam a fração de todas as funcionalidades imagináveis do Portal. A revisão oficial REV-PORT-01 a REV-PORT-10 identificou itens que precisam ser reconciliados com os 44 requisitos e 170 CT, sem inflar o denominador nem declarar cobertura baseada apenas em rotas:

- **Início (REV-PORT-01):** a tela apresenta o total/contexto de veículos; faltam reconciliação e evidência dos resumos de serviços, próximos agendamentos, orçamentos pendentes, último serviço e atalhos autorizados.
- **Meus veículos (REV-PORT-03):** lista, busca, paginação e histórico têm controles aprovados, mas é necessário conferir campos do veículo, história de manutenção e atalhos. A justificativa de NÃO APLICÁVEL dos CT-ISO-002/003 deve ser revista diante da rota de histórico existente.
- **Meus serviços (REV-PORT-04):** reconciliar ordens, previsão, peças, valores, anexos e histórico com os contratos; aprovação de famílias de testes não comprova presença de todos os recursos visuais.
- **Documentos (REV-PORT-06):** após CT-DOC-007 o Portal expõe comprovantes de pagamento autorizados. Ainda é necessário inventariar as origens de orçamentos autorizados, OS, inspeções/checklists, relatórios e garantias emitidas, sem adicionar documentos fiscais ou boletos fora do escopo aprovado.
- **Minha conta (REV-PORT-07):** há troca segura de e-mail e as preferências operacionais agora têm persistência/API/interface. Entrega operacional ainda não respeita preferências (CT-NOT-005); perfil completo, telefone, senha, privacidade, encerramento da conta e gestão de vínculos ainda precisam ser reconciliados com D11/RF/RN.
- **Design System (REV-PORT-08):** DS-09 foi comprovado por build; adoção shadcn/ui, tokens, temas, contraste, teclado, estados e responsividade permanecem parciais ou sem evidência individual por tela.
- **APIs (REV-PORT-09):** inventariar operações backend, DTOs, payloads, erros e autenticação contra as 53 operações e 71 schemas OpenAPI de alvo. Contagens de páginas BFF e rotas não comprovam equivalência contratual.
- **CI e entrega (REV-PORT-10):** reconciliar gatilhos de branch e gates de QA com a branch autorizada e os critérios do produto; o build e typecheck local não aprovam sozinho o pipeline.

Essas lacunas não alteram os denominadores atuais (44 requisitos, 170 CT e 128 combinações DS por tela/unidade). A matriz não possui ainda um inventário completo de funcionalidades com denominador verificável; portanto **90,0% é o percentual de RF/RN integralmente demonstrados (36/40), não uma afirmação de que 90% de toda a implementação do Portal está concluída**. Os itens acima passam a orientar os próximos lotes e só serão incorporados aos percentuais depois de mapeamento objetivo, sem duplicar os controles existentes.

### Continuidade DEV — preferências da Minha conta, 08/12/2026

- **Implementação incremental:** adicionadas `GET/PATCH /v1/portal/preferencias`, migration V402, BFF autenticado e seção acessível de preferências em Minha conta. A conta controla dez combinações operacionais PORTAL/EMAIL; a API exige o conjunto exato, protege atualizações concorrentes por versão e registra auditoria. Defaults permanecem habilitados para compatibilidade.
- **CT-NOT-006:** `APROVADO`. `PortalOutboxDispatcherIntegrationTest` passou 4/4; com as dez opções operacionais desabilitadas, o alerta de segurança continuou sendo entregue ao SMTP de loopback. Playwright autenticado passou 1/1 e mostrou somente as dez opções operacionais. Nenhum e-mail real foi enviado.
- **CT-NOT-005:** implementação e armazenamento comprovados por integração 3/3 e Playwright 1/1, mas permanece `PENDENTE`: não existe produtor/consumidor operacional que aplique as preferências ao despacho dos cinco tipos de atualização. Não foi inferido cumprimento a partir do CRUD.
- **E2E/UI:** login real via convite/ativação, PATCH/BFF `no-store`, persistência de dez linhas e valor selecionado confirmados no PostgreSQL 16.16/Testcontainers. Viewport 390 px sem overflow horizontal; captura expôs que a navegação mostra somente parte dos sete itens, apontado à CT-UI-005 pendente. Capturas: `evidencias/ui/portal-preferencias-operacionais-real.png` e `evidencias/ui/portal-preferencias-operacionais-mobile-390.png`.
- **DEV persistente:** backup validado fora do repositório; Flyway validou 47 migrations e aplicou V387–V402. PostgreSQL 16.16 em `nerisys/public`, API e Angular prontos; V402 tem cinco constraints e nenhuma linha de teste. A API e o BFF responderam 401 sem sessão.
- **Percentuais recalculados pela matriz:** 153/168 CT aplicáveis aprovados (91,1%), 14 pendentes, 1 bloqueado e 2 não aplicáveis; RF/RN completos 36/40 (90,0%), RN 17/19, RNF 0/4. Minha conta: 14/17 CT diretos (82,4%); 0/7 telas integralmente homologadas; DS: 8/128 (6,3%). A aprovação de CT-NOT-006 não conclui RF-CON-001, pois CT-NOT-005, 007 e 008 seguem pendentes.
- **Pendências seguintes:** investigar efeitos de revogação no escopo global das notificações (CT-NOT-007), mantendo vínculos separados da conta; reconciliar CT-NOT-008 sem inferir edição de cadastro comercial; corrigir a descoberta/acesso da navegação mobile e os demais gates DS.

### Atualização de progresso — CT-NOT-007/008, 08/12/2026

- **CT-NOT-008 aprovado:** teste direcionado em PostgreSQL comprovou que a troca confirmada modifica apenas `contas_portal.email_normalizado`, mantém `cliente.email` intacto e preserva login/vínculo ativo. E2E anterior do formulário de perfil foi reutilizado porque os componentes e serviços de produção não mudaram. Evidência: `evidencias/l3-ct-not-008-email-perfil-isolado.md`.
- **CT-NOT-007 pendente:** não existe feed, rota ou produtor de notificação operacional associado a vínculo; controles aprovados de revogação em documento/mídia não são equivalentes. Evidência: `evidencias/l3-ct-not-007-revogacao-sem-pipeline.md`.
- **Indicadores atuais:** 154/168 CT aplicáveis aprovados (91,7%), 13 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados; Minha conta 15/17 CT diretos (88,2%). RF/RN 36/40 (90,0%), RN 17/19 (89,5%), RNF 0/4; DS 8/128 (6,3%); 0/7 telas integralmente homologadas.
- **Execução:** o reteste amplo de autenticação/Playwright foi encerrado após quase oito minutos sem retorno; exit 137 e nenhum resultado parcial foi contado. O teste de integração focado passou 1/1 (38,71 s; Maven 49,399 s; Testcontainers/Flyway V402). Próximos lotes: CT-NOT-005/007 e CT-UI-005, além dos demais gates de Design System.
