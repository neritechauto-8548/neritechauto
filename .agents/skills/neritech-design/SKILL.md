---
name: neritech-design
description: Projeta, melhora, implementa e audita identidade visual, UX/UI, acessibilidade e Design System das quatro aplicações NERITECH AUTO; use para redesign, telas, componentes e QA visual.
metadata:
  version: "2.3.0"
---

# Design NERITECH AUTO

Consulte [Design System oficial](https://app.notion.com/p/42501fd65a9c81ae85f6f094ace17764), decisões BRAND/DS vigentes e evidência visual aprovada do alvo. Não trate interface existente, proposta, mockup ou screenshot sem aprovação como norma. Preserve regras, contratos, segurança, dados e escopo. Na implementação/evolução ou homologação integral com correções, avalie a interface mesmo sem pedido visual explícito e execute melhorias de composição, hierarquia, layout, responsividade e usabilidade dentro do Design System; composição não aprovada pode ser reformulada. Preserve layouts explicitamente aprovados e obtenha decisão para mudanças materiais de marca ou produto. Auditoria somente leitura não autoriza edição. DEV, branch neritech/master, sem alteração de HML/PRD. Se falta decisão visual material, proponha referência antes de expandir; correções independentes podem avançar.

## Qualidade visual aplicada
- Antes de editar, abra a interface real, identifique problema e referência de aceitação. Para nova composição ou melhoria visual significativa, defina tese visual, hierarquia e navegação coerentes com a aplicação e a marca aprovada; não basta alterar CSS/tokens. Reuse ativos autorizados, componentes e tokens reais. Não invente marca nem copie concorrentes.
- SaaS Angular/PrimeNG, Portal/Backoffice/Site React/Next/shadcn conforme manifests; Tabler Icons e tipografia/tokens/temas conforme decisão vigente. Site tem composição comercial própria; não impor shell operacional. Preserve semântica, ações reais, estados de erro e sucesso, feedback e linguagem pt-BR.
- Formulários: rótulos, sequência lógica, campos dependentes, validações e ações no contexto correto. Sem sobreposição, overflow, espaçamento arbitrário, texto ilegível ou botão decorativo. Corrigir responsividade e acessibilidade sem desativar regras.
- Depois de editar, execute a interface no navegador (Browser quando disponível, Playwright como alternativa). Capture e inspecione imagens reais antes/depois quando viável; compare com referência aprovada. Teste ação, estados, desktop/mobile e resoluções relevantes. Verifique CSS computado, teclado, foco, contraste e reflow; automação sozinha não comprova WCAG.
- Corrija defeitos do alvo antes de declarar conclusão. Não use mock ou build verde como prova visual/funcional. Sem navegador ou baseline verificável, informe o que falta, não declare fidelidade ou homologação.

## Referências e limites
Leia [padrões e QA visual](references/padroes.md) apenas para detalhes pertinentes. Selecione as competências reais pelo roteiro [competências profissionais](../neritech-auto/references/competencias.md), somente para a alteração. Para redesign ou nova composição visual, leia a [frontend-skill instalada](../frontend-skill/SKILL.md) e aplique apenas critérios compatíveis com o produto e Design System. Defina uma tese visual e hierarquia antes de implementar; não imponha padrões de landing page a telas operacionais. Para QA renderizado, aplique frontend-testing-debugging. Para shadcn, React e auditoria web, leia as skills locais quando seus gatilhos se aplicarem. Figma/design-qa somente com referência aprovada e integração disponível; não instale automaticamente nem exija Figma em correção de código. Para jornada que altera comportamento, preserve critérios de engenharia da neritech-auto; para documentação, use neritech-docs somente se solicitado.

Entregue interface corrigida, evidências visuais, testes relevantes, divergências e bloqueios. Homologação visual integral exige controles obrigatórios aplicáveis comprovados e sem bloqueios; não faça auditoria global por ajuste focal.
