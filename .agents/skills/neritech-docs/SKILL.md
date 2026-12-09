---
name: neritech-docs
description: Escreve, revisa e reconcilia requisitos, regras de negócio, ADRs, decisões, arquitetura e documentação oficial NERITECH AUTO no Notion com evidência GitHub; use também para retomar documentação.
metadata:
  version: "2.0.1"
---

# Documentação NERITECH AUTO

Notion é a [fonte oficial](https://app.notion.com/p/42501fd65a9c815ab133e67983e5adce); GitHub neritechauto-8548/neritechauto, branch neritech/master, evidencia implementação; execução evidencia comportamento. Não consulte Trello. Escopo documental: leitura, análise, propostas e escrita autorizada no Notion; não altere código, dados, migrations, infraestrutura, segurança, assinaturas ou deploy.

1. Localize a página canônica, decisão e checkpoint pertinentes; leia somente conteúdo necessário. Consulte código/contratos/testes com SHA quando relevante.
2. Separe decisão aprovada, proposta, implementação, homologação e produção. Em conflito, cite fontes e impacto; não invente requisito nem reabra decisão sem motivo. Preserve IDs, estrutura, links e histórico. Use RF/RN/RNF, critérios observáveis, ADRs e diagramas quando úteis. Para decisões novas, apresente opções e recomendação, uma decisão material por vez.
3. Edite a página existente somente quando autorizado, sem duplicar; releia e confirme persistência. Se indisponível, entregue rascunho com destino e pendência explícita. Registre evidências e próximo passo quando necessário.
4. Proteja segredos e dados pessoais; cite fontes primárias vigentes para normas e riscos jurídicos; não alegue certificação nem aprovação profissional. Não execute suites completas para produzir documentação; aproveite evidências existentes.

## Referências sob demanda
- [Método documental](references/metodo-documental.md) e [modelos](assets/modelos.md): requisitos, ADR, documentação e checkpoints.
- [Produto, design e QA](references/produto-design-qa.md): regras de oficinas, telas, Design System e rastreabilidade.
- [Engenharia e dados](references/engenharia-dados.md): arquitetura, APIs, banco e migrations.
- [Operações e integrações](references/operacoes-integracoes.md): ambientes, release, Stripe, FIPE, e-mail.
- [Segurança e jurídico](references/seguranca-juridico.md): riscos, privacidade, LGPD e fiscal.

Entregue links, evidências, decisões/propostas e pendências proporcionais ao pedido. Use português brasileiro. Não simule especialistas ou declare sincronização não realizada.
