# L3 — CT-PROJ-004: imagem ausente sem imagem fictícia

- **Data:** 07/12/2026 UTC.
- **Branch/base:** `neritech/master`, após `b09e2db3` (CT-PROJ-003).
- **Objetivo:** garantir que veículos sem imagem cadastrada não recebam foto ilustrativa apresentada como dado real.
- **Critério de aceitação:** o resumo mantém `imagemDocumentoId` nulo quando não há imagem; a lista não apresenta imagem falsa, quebrada ou inventada e pode exibir um ícone neutro.
- **Resultado esperado:** ausência de imagem é representada honestamente e não cria vínculo/documento fictício.

## Evidência e resultado

- **API/PostgreSQL:** o teste `vinculoESeletorNaoConfiavelIsolaVeiculosEEstadosInativosBloqueiamDados`, em `evidencias/l2-vinculo-veiculos.md`, conferiu `$.items[0].imagemDocumentoId == null` para o veículo sem imagem; a execução focada passou e o relatório registra os retestes.
- **Contrato BFF:** `PortalCliente/lib/portal-contract.ts` aceita `imagemDocumentoId` como nulo validado, sem gerar URL ou valor de substituição.
- **Interface atual:** `PortalCliente/app/(portal)/veiculos/page.tsx` renderiza somente o ícone neutro `CarFront` no cartão; não usa `<img>`, URL padrão ou fotografia de outro veículo. A captura da tela atual foi obtida pelo Playwright real já aprovado no CT-PROJ-002 e mostra o ícone sem imagem fictícia.
- **Reuso:** API, contrato e componente não mudaram desde a evidência citada. O teste real e a captura foram reutilizados; nenhuma repetição de suíte foi necessária.
- **Captura inspecionada:** `evidencias/ui/portal-abas-concorrentes-oficina-a.png` (cartão sem imagem com ícone neutro). O cenário usa dados sintéticos identificados no teste.

## Aplicabilidade das 42 seções

- **Aplicáveis:** 01–07 (escopo, evidência e rastreabilidade); 12 e 13 (conteúdo apresentado na listagem); 18–23 e 25–27 (contrato API/BFF, banco, privacidade e consistência); 30 e 32 (representação visual acessível); 36–42 (teste, reuso, inspeção, checkpoint e Git).
- **Não aplicáveis a este controle:** 08–11 e 14–17 (regras automotivas, campos/CRUD, máscaras, estados e jornadas não definem a ausência de imagem); 24 (sem alteração de permissões); 28–29 (tipografia/formulário fora do critério); 31 e 33 (responsividade/desempenho não são critérios de imagem ausente); 34–35 (sem integração externa ou exportação).

## Homologação

**APROVADO** para CT-PROJ-004. Sem dado de imagem, API e tela preservam a ausência e mostram apenas um ícone genérico, sem foto fictícia.

- **Matriz:** CT-PROJ-004 `APROVADO`.
- **Próximo controle:** CT-PROJ-005 — privacidade na transferência de proprietário.
