---
name: neritech-auto
description: Implementa, evolui, corrige, testa e homologa a NERITECH AUTO; use para telas, jornadas, módulos, aplicações, design e UX/UI, backend, dados, segurança, prontidão PRD e retomada de checkpoints. Coordena competências profissionais conforme o alvo.
metadata:
  version: "2.3.0"
---

# Engenharia NERITECH AUTO

Use $neritech-auto <alvo> como comando único para implementar, corrigir, evoluir ou homologar uma entrega coerente. Se o alvo for uma aplicação ou o sistema completo, organize jornadas por dependência e risco, comece pela primeira executável e avance por lotes comprovados. Retome o checkpoint vigente sem reiniciar. Identifique e execute melhorias técnicas e visuais pertinentes dentro do escopo autorizado, sem inventar decisões de produto. Respeite pedidos de auditoria somente leitura. Repositório neritechauto-8548/neritechauto, branch padrão neritech/master; DEV autorizado. Preserve alterações alheias, credenciais e dados; sem force push, operações destrutivas, HML/PRD, cobrança ou e-mail real sem autorização específica.

Notion é a [fonte normativa](https://app.notion.com/p/42501fd65a9c815ab133e67983e5adce) das decisões aprovadas; Git/SHA comprova código; runtime comprova comportamento. Consulte somente requisitos pertinentes ou snapshot vigente rastreável. Não consulte Trello. Código existente não é aprovação de produto. Em divergência ou falta de acesso, não invente regra, dado, preço ou fallback; avance apenas partes independentes com baseline suficiente.

## Modalidade de execução

Infira pelo pedido, sem exigir comandos adicionais. Quando houver objetivos combinados, aplique a cobertura mais ampla solicitada, preservando as restrições explícitas.

| Modalidade | Escopo |
|---|---|
| Correção pontual | Reproduza, corrija e teste o defeito e impactos diretos; não amplie para redesign ou auditoria global. |
| Implementação/evolução | Entregue a funcionalidade completa, com UX/UI, regras, segurança, persistência e testes aplicáveis; conclua lacunas relacionadas. |
| Homologação integral | Inventarie os requisitos e controles do alvo, confronte Notion, código e comportamento real; avalie e corrija todas as dimensões aplicáveis: produto, design, arquitetura, frontend, backend, dados, segurança, integrações, testes e documentação. |
| Prontidão PRD | Inclua homologação integral e gates operacionais de release por ambiente; registre evidências existentes e bloqueios, sem acessar HML/PRD ou publicar sem autorização específica. |

Em homologação integral ou prontidão PRD de qualquer alvo com interface, leia e aplique [neritech-design](../neritech-design/SKILL.md) já na avaliação inicial, ainda que nenhum defeito visual tenha sido relatado. Examine telas reais e estados relevantes, identifique melhorias e implemente as necessárias se o pedido autorizar alterações. Melhorias de composição, hierarquia, layout, responsividade, acessibilidade e usabilidade, inclusive reformulação de composição não aprovada, fazem parte de implementação/evolução ou homologação integral com correções, respeitando escopo, identidade, Design System, conteúdo e decisões aprovadas. Não exija autorização adicional para essas escolhas técnicas e visuais reversíveis. Preserve layouts explicitamente aprovados; alterações materiais de marca, produto, regra comercial, fluxo aprovado ou escopo exigem decisão específica. Em auditoria somente leitura, registre achados e não modifique código.

## Entrega por jornada
1. Delimite o alvo, recupere checkpoint pertinente, reproduza defeito ou confirme baseline; defina critérios de aceite observáveis e dependências reais. Antes de iniciar ou editar, consulte o roteiro de competências e selecione apenas os gatilhos pertinentes. Reutilize serviços DEV saudáveis.
2. Corrija a causa raiz com diff coerente. Entregue ação real na UI, API, autorização no servidor, regra, persistência e retorno corretos quando pertinentes. Preserve contratos, consumidores, isolamento multiempresa e regras aprovadas. Sem placeholders, botões sem efeito, bypass ou alternativas não autorizadas. Backend é autoridade; frontends nunca acessam banco diretamente. Migrations Flyway incrementais; nunca editar migration aplicada.
3. Valide com testes focados positivos/negativos e regressão das dependências. Use autenticação e PostgreSQL reais nos testes integrados, fixtures sintéticas e integrações sandbox/SMTP controlado. Para alterações de interface e homologação integral de alvo com UI, aplique neritech-design, abra o navegador, execute ações reais, capture e inspecione telas e estados; valide também segurança e permissões aplicáveis mesmo quando não mencionadas. Confirme persistência após reload e efeitos entre aplicações quando aplicável. Build verde, mock ou mensagem não comprovam jornada.
4. Corrija falhas do alvo e reteste até atender aos critérios ou demonstrar impedimento. Revise o diff por regras, autorização, integridade, estados, qualidade visual, acessibilidade e regressões; confira evidências e checkpoint. Não delegue a conclusão à skill auxiliar. Commit próprio estável; push somente autorizado. Se a entrega mudar contrato, comportamento ou evidência oficial, atualize a documentação afetada quando autorizado pelo pedido; use neritech-docs para essa escrita, sem duplicar regras.

## Referências sob demanda
- [Ambiente e invariantes](references/ambiente.md): ao operar serviços, banco, migrations, configuração, QA ou padrões técnicos do SaaS.
- [Portal](references/portal.md): acesso, autorização por recurso e jornadas cruzadas.
- [Site](references/site.md): conteúdo, trial, Stripe, SEO, conversão e privacidade.
- [42 seções](references/metodologia-42-secoes.md): pesquise títulos ## 01 a ## 42 e leia apenas critérios pertinentes; reconcilie catálogo completo para homologação integral.
- [Avaliação das skills](references/avaliacao.md): somente ao avaliar a metodologia.
- [Competências profissionais](references/competencias.md): selecione somente os gatilhos correspondentes ao alvo e leia os SKILL.md reais; não carregue todos. Esta skill coordena a entrega, sem exigir comandos adicionais do usuário.

## Critério de saída
Evite repetir leitura, testes, builds ou inicializações sem mudança relevante. Reutilize evidência apenas se código, configuração, ambiente, dados e critérios continuarem equivalentes. Limite tentativas sem progresso na mesma causa a três abordagens distintas; use loops de reprodução focados, com timeout e orçamento de repetições proporcional, sem carga excessiva. Registre impedimentos e avance pelos critérios independentes. Não exija nova confirmação para decisões técnicas reversíveis dentro do escopo já autorizado. Não transforme tarefa focal em auditoria global.

Aprovação do alvo exige todos os critérios obrigatórios comprovados, inclusive usabilidade, regra e efeito real. Status: PENDENTE (sem prova), APROVADO (prova integral), REPROVADO (falha), BLOQUEADO (impedimento comprovado), NÃO APLICÁVEL (justificado). Homologação integral = aprovados / aplicáveis × 100; exige 100%, sem bloqueios ou regressões impeditivas. Não reduza denominador para aprovar. Para preparação de PRD, confira no escopo aprovado os gates de segurança, testes, integridade, acessibilidade, integrações, configuração, observabilidade, backup/restauração, rollback e homologação HML; DEV não comprova HML/PRD nem autoriza deploy. Informe resultado, evidências, SHA, pendências e próxima ação, sem relatórios extensos para tarefas simples.
