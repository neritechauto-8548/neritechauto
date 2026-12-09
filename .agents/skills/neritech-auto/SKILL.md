---
name: neritech-auto
description: Implementa, corrige, testa e homologa funcionalidades da NERITECH AUTO no DEV, incluindo jornadas entre aplicações.
metadata:
  version: "2.0.0"
---

# Engenharia NERITECH AUTO

Use $neritech-auto <alvo> para implementar, corrigir ou retomar uma entrega coerente. Respeite pedidos de auditoria somente leitura. Repositório neritechauto-8548/neritechauto, branch padrão neritech/master; DEV autorizado. Preserve alterações alheias, credenciais e dados; sem force push, operações destrutivas, HML/PRD, cobrança ou e-mail real sem autorização específica.

Notion é a [fonte normativa](https://app.notion.com/p/42501fd65a9c815ab133e67983e5adce) das decisões aprovadas; Git/SHA comprova código; runtime comprova comportamento. Consulte somente requisitos pertinentes ou snapshot vigente rastreável. Não consulte Trello. Código existente não é aprovação de produto. Em divergência ou falta de acesso, não invente regra, dado, preço ou fallback; avance apenas partes independentes com baseline suficiente.

## Entrega por jornada
1. Delimite o alvo, recupere checkpoint pertinente, reproduza defeito ou confirme baseline; defina critérios de aceite observáveis e dependências reais. Reutilize serviços DEV saudáveis.
2. Corrija a causa raiz com diff coerente. Entregue ação real na UI, API, autorização no servidor, regra, persistência e retorno corretos quando pertinentes. Preserve contratos, consumidores, isolamento multiempresa e regras aprovadas. Sem placeholders, botões sem efeito, bypass ou alternativas não autorizadas. Backend é autoridade; frontends nunca acessam banco diretamente. Migrations Flyway incrementais; nunca editar migration aplicada.
3. Valide com testes focados positivos/negativos e regressão das dependências. Use autenticação e PostgreSQL reais nos testes integrados, fixtures sintéticas e integrações sandbox/SMTP controlado. Para alteração visual, use critérios de neritech-design; abra o navegador, execute ações reais, capture e inspecione telas e estados. Confirme persistência após reload e efeitos entre aplicações quando aplicável. Build verde, mock ou mensagem não comprovam jornada.
4. Corrija falhas do alvo e reteste até atender aos critérios ou demonstrar impedimento. Revise diff, evidências e checkpoint. Commit próprio estável; push somente autorizado. Atualize documentação afetada se solicitado, via neritech-docs; não duplique regras.

## Referências sob demanda
- [Ambiente e invariantes](references/ambiente.md): ao operar serviços, banco, migrations, configuração, QA ou padrões técnicos do SaaS.
- [Portal](references/portal.md): acesso, autorização por recurso e jornadas cruzadas.
- [Site](references/site.md): conteúdo, trial, Stripe, SEO, conversão e privacidade.
- [42 seções](references/metodologia-42-secoes.md): pesquise títulos ## 01 a ## 42 e leia apenas critérios pertinentes; reconcilie catálogo completo para homologação integral.
- [Avaliação das skills](references/avaliacao.md): somente ao avaliar a metodologia.
Use outras skills somente quando necessárias e disponíveis, sem inventariar especialistas a cada tarefa.

## Critério de saída
Evite repetir leitura, testes, builds ou inicializações sem mudança relevante. Reutilize evidência apenas se código, configuração, ambiente, dados e critérios continuarem equivalentes. Após três tentativas distintas sem progresso na mesma causa, registre bloqueio e avance no trabalho independente. Não transforme tarefa focal em auditoria global.

Aprovação do alvo exige todos os critérios obrigatórios comprovados, inclusive usabilidade, regra e efeito real. Status: PENDENTE (sem prova), APROVADO (prova integral), REPROVADO (falha), BLOQUEADO (impedimento comprovado), NÃO APLICÁVEL (justificado). Homologação integral = aprovados / aplicáveis × 100; exige 100%, sem bloqueios ou regressões impeditivas. Não reduza denominador para aprovar. DEV não comprova HML/PRD nem autoriza deploy. Informe resultado, evidências, SHA, pendências e próxima ação, sem relatórios extensos para tarefas simples.
