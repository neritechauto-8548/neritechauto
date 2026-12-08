# Portal do Cliente 2.0 — diagnóstico de continuidade

**Data:** 08/12/2026 UTC
**Branch:** `neritech/master`
**Base publicada conhecida:** `c179c08a` (merge de atualização paralela da skill, após `60a7a137` que reabriu CT-DOC-007). Alterações locais não relacionadas foram preservadas e não entraram neste lote.

## Fórmulas e limites

- Fonte funcional: especificação oficial Portal do Cliente no Notion; Design System: decisões DS-01 a DS-16.1 no Notion. As 11 decisões funcionais, 8 ADRs, 44 RF/RN/RNF, 41 CA e 170 CT foram preservados.
- Cobertura de rastreabilidade: 44/44 requisitos associados à matriz (100.0%).
- Implementação funcional demonstrada: requisitos RF/RN com todos os CT associados `APROVADO` = 34/40 (85.0%). Requisitos plenamente demonstrados, incluindo RNF = 34/44 (77.3%). Isso mede evidência aceita por requisito, não quantidade de linhas implementadas.
- Regras de negócio: RN plenamente demonstradas = 16/19 (84.2%). RNF = 0/4 (0.0%).
- Testes: 150/168 CT aplicáveis `APROVADO` (89.3%).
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
| Minha conta | 60.0% (3/5) | 6.3% (1/16 decisões visuais: DS-09; restante ainda sem aprovação por tela) | 50.0% (1/2) | 76.5% (13/17) | 0% (0/1 tela integralmente homologada) |
| Interfaces auxiliares | 100.0% (7/7) | 6.3% (1/16 decisões visuais: DS-09; restante ainda sem aprovação por tela) | 100.0% (3/3) | 100.0% (25/25) | 0% (0/1 tela integralmente homologada) |
| **Consolidado rastreável** | **34/40 = 85.0% RF/RN** | **8/128 = 6.3%** | **16/19 = 84.2%** | **150/168 = 89.3%** | **0/7 = 0%** |

## Estado da matriz de homologação

- **170 controles:** 150 APROVADO, 17 PENDENTE, 1 BLOQUEADO, 2 NÃO APLICÁVEL, 0 REPROVADO.
- Aplicáveis: 168; taxa de aprovação 89.3%.
- Pendências: CT-NOT-003 a CT-NOT-008; CT-UI-001 e CT-UI-003 a CT-UI-008; CT-OPS-001 a CT-OPS-004.
- Bloqueio: CT-SEC-006, proxy HML sem endpoint/configuração verificável no workspace DEV; HML/PRD não foram acessados.
- Não aplicáveis por capacidade/escopo: CT-ISO-002 e CT-ISO-003 (não existe detalhe de veículo aprovado); decisão permanece registrada com justificativa.

## Funcionalidades concluídas e parciais

- **Concluído por evidência funcional direta:** Início 4/4 CT; Agendamentos 12/12; Meus veículos 8/8; Meus serviços 36/36; Orçamentos 36/36; Documentos 12/12 após CT-DOC-007; interfaces auxiliares D01–D04 25/25. Isso não equivale à homologação integral das telas.
- **Parcial:** Minha conta 13/17 CT; suíte transversal de notificações e operação; adoção do Design System além do DS-09; cobertura formal de acessibilidade, estados de tema e testes visuais por tela.
- **Rotas:** o build confirmou a presença estrutural das sete rotas oficiais. Presença de rota não foi usada como percentual de funcionalidade.
- **Defeito corrigido neste lote:** template Jasper do comprovante ocultava título e valor com caixas tipográficas estreitas; tamanho/altura ajustados, e teste direcionado passou.
- **Skill complementar:** a skill local `neritech-design` não está disponível neste executor. A documentação oficial DS do Notion foi consultada e aplicada; essa indisponibilidade não impede o código, mas impede declarar uso da skill local.

## Próximas atividades

1. CT-NOT-002 aprovado: falha SMTP transitória, nova tentativa com a mesma chave idempotente e apenas uma mensagem aceita. Evidência: `evidencias/l3-ct-not-002-retry-idempotente.md`.
2. CT-NOT-003 a CT-NOT-008: falhas permanentes, limites, concorrência, segurança e observabilidade do outbox conforme critério individual.
3. CT-UI-001 e CT-UI-003 a CT-UI-008: completar gates cross-screen por teste, modo claro/escuro/sistema, responsividade e acessibilidade.
4. CT-OPS-001 a CT-OPS-004: validar diagnósticos operacionais aplicáveis em DEV.
5. Retomar adoção DS incremental após lote funcional: completar tokens por componentes/telas, testar temas manual e sistema, ícones visualmente, responsividade e WCAG.
6. CT-SEC-006 permanece dependente de configuração HML não presente; não acessar HML/PRD sem configuração aprovada.
