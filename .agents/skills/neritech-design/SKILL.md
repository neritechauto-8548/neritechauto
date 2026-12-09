---
name: neritech-design
description: Projeta, implementa e valida identidade visual, UX/UI e Design System das quatro aplicações NERITECH AUTO.
metadata:
  version: "2.0.0"
---

# Design NERITECH AUTO

Consulte [Design System oficial](https://app.notion.com/p/42501fd65a9c81ae85f6f094ace17764), decisões BRAND/DS vigentes e evidência visual aprovada do alvo. Não trate interface existente, proposta, mockup ou screenshot sem aprovação como norma. Preserve regras, contratos, segurança, dados e escopo; redesign autorizado pode substituir layout ruim. DEV, branch neritech/master, sem alteração de HML/PRD. Se falta decisão visual material, proponha referência antes de expandir; correções independentes podem avançar.

## Qualidade visual aplicada
- Antes de editar, abra a interface real, identifique problema e referência de aceitação. Para redesign, defina composição, hierarquia, navegação e marca coerentes com a aplicação; não basta alterar CSS/tokens. Reuse ativos autorizados, componentes e tokens reais. Não invente marca nem copie concorrentes.
- SaaS Angular/PrimeNG, Portal/Backoffice/Site React/Next/shadcn conforme manifests; Tabler Icons e tipografia/tokens/temas conforme decisão vigente. Site tem composição comercial própria; não impor shell operacional. Preserve semântica, ações reais, estados de erro e sucesso, feedback e linguagem pt-BR.
- Formulários: rótulos, sequência lógica, campos dependentes, validações e ações no contexto correto. Sem sobreposição, overflow, espaçamento arbitrário, texto ilegível ou botão decorativo. Corrigir responsividade e acessibilidade sem desativar regras.
- Depois de editar, execute a interface no navegador (Browser quando disponível, Playwright como alternativa). Capture e inspecione imagens reais antes/depois quando viável; compare com referência aprovada. Teste ação, estados, desktop/mobile e resoluções relevantes. Verifique CSS computado, teclado, foco, contraste e reflow; automação sozinha não comprova WCAG.
- Corrija defeitos do alvo antes de declarar conclusão. Não use mock ou build verde como prova visual/funcional. Sem navegador ou baseline verificável, informe o que falta, não declare fidelidade ou homologação.

## Referências e limites
Leia [padrões e QA visual](references/padroes.md) apenas para detalhes pertinentes. Use shadcn, frontend-testing-debugging, Vercel ou Figma se disponíveis e úteis à tarefa; não instale automaticamente ou exija Figma em correção de código. Para jornada que altera comportamento, preserve critérios de engenharia da neritech-auto; para documentação, use neritech-docs somente se solicitado.

Entregue interface corrigida, evidências visuais, testes relevantes, divergências e bloqueios. Homologação visual integral exige controles obrigatórios aplicáveis comprovados e sem bloqueios; não faça auditoria global por ajuste focal.
