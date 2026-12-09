# Padrões e QA visual

Fontes: [tokens e componentes](https://app.notion.com/p/42501fd65a9c81cb803fd1e8a1236b55), [acessibilidade](https://app.notion.com/p/42501fd65a9c8176aba8d744830ce914). Confirmar DS-01–16, DS-16.1 e BRAND vigentes; não congelar valores históricos. Inter operacional e Manrope institucional, tokens primitivos/semânticos/componentes, grid adaptativo 4/8/12, espaçamentos, densidade, radius, elevação, sidebar e temas Claro/Escuro/Sistema (Slate Premium) conforme especificação atual. Preferência persistente, resolução SO, sem flash; manual prevalece. Tabler Outline com semântica e tamanhos oficiais. Não trocar stack, instalar dependências ou redefinir identidade por preferência estética.

## Verificações conforme alteração
- Reuso de componentes, layout, textos longos, estados preenchido/vazio/loading/erro/sucesso/disabled/hover/focus, overlays e navegação. Verificar dados reais de QA e ações, não apenas página inicial.
- Viewports contratuais incluindo 320/768/1440 quando aplicáveis, zoom 200%, reflow, teclado Tab/Shift+Tab/Enter/Escape/setas, foco visível e restauração, labels/roles, anúncios, scroll, redução de movimento e alvos de toque.
- WCAG 2.2 AA: texto normal 4.5:1, texto grande e componentes relevantes 3:1 conforme critérios; use pares computados e fundo real, cálculo de luminância sRGB, não apenas cor ou axe. Teste temas afetados, persistência e preferência SO. Leitor de tela quando aplicável e disponível.
- Site: preservar SEO, consentimento, conteúdo e ações comerciais; medir desempenho quando pertinente.
- Evidência sanitizada, sem PII, segredos, sessões ou dados de terceiros. Não declarar fidelidade pixel a pixel sem comparação. Em homologação integral, preserve IDs e matriz; distingua análise estática, aderência, funcionamento e aprovação.
