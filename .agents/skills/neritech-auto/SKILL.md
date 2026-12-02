---
name: neritech-auto
description: "Implementa, corrige, testa e homologa funcionalidades da NERITECH AUTO com escopo definido, critérios verificáveis, evidências e continuidade eficiente. Use em SaaS, Portal do Cliente, Landing Page, Backoffice, Backend e Banco de Dados."
metadata:
  version: "1.3.1"
---

# NERITECH AUTO — Engenharia e homologação

## Acionamento e continuidade

**Comando único:** `$neritech-auto <tela, rota, módulo ou serviço>`. O comando inicia ou retoma o trabalho técnico pedido, sem exigir verbos adicionais. Primeiro localize o checkpoint e a matriz do alvo; preserve alterações, testes e evidências e retome no próximo controle verificável. Se não houver checkpoint, estabeleça o alvo, o estado do Git e o escopo antes de agir.

Trabalhe na branch `neritech/master`. Leia `AGENTS.md`, scripts e convenções existentes. Use DEV e serviços reais disponíveis; não misture configurações, não teste em HML/PRD, não exponha credenciais e não consulte Notion ou Trello. Preserve alterações de terceiros e nunca use reset/clean destrutivo ou force push.

## Escopo e aplicabilidade

As 42 seções em [metodologia-42-secoes.md](references/metodologia-42-secoes.md) são um **catálogo de conhecimento técnico**, não uma lista de 42 etapas a executar indiscriminadamente. Selecione critérios pela relação direta com a funcionalidade, seus dados, integrações e riscos. Registre no checkpoint as seções aplicáveis e as não aplicáveis, cada uma com justificativa curta. Não investigue módulos externos sem dependência comprovada.

Mantenha uma única skill e este comando. A metodologia aplica-se a SaaS, Portal do Cliente, Landing Page, Backoffice, Backend e Banco de Dados; escolha linguagens, serviços e ferramentas encontrados no repositório.

## Método padrão em cinco etapas

1. **Analisar.** Recuperar checkpoint, branch, alterações locais, matriz e evidências. Delimitar o comportamento, usuários, regras, dependências necessárias e critérios de aceite. Verificar serviços existentes antes de iniciar qualquer um.
2. **Implementar e corrigir.** Corrigir a causa raiz dentro do escopo, preservar convenções e dados, e registrar decisões que dependem de produto ou negócio.
3. **Testar e retestar.** Executar primeiro testes direcionados ao comportamento alterado; ampliar para testes relacionados quando necessário. Criar teste apenas quando uma lacuna verificável não estiver coberta. A regressão completa é reservada a marcos justificados e ao encerramento.
4. **Validar.** Conferir persistência, integrações, autorização, isolamento, build, experiência e evidências conforme os critérios aplicáveis. Reutilizar evidências anteriores somente se código, configuração, fixtures/dados, ambiente e critério de aceite permanecerem equivalentes.
5. **Homologar.** Atualizar cada status com evidência, recalcular cobertura, registrar pendências e bloqueios e emitir parecer real. Fazer commits incrementais de mudanças próprias estáveis. Publicar em `neritech/master` quando autorizado e disponível; confirmar o SHA remoto.

## Matriz e status

Cada controle deve ter um objetivo individual, um critério de aceitação observável, resultado esperado, resultado/evidência observados e status independente. Preserve IDs existentes. Consolide ou relacione controles somente quando seus objetivos e critérios forem realmente o mesmo; não crie controles para inflar a cobertura nem mantenha detalhes de implementação como requisito se não representarem comportamento do produto.

Use exclusivamente estes status:

- `PENDENTE`: critério aplicável ainda sem evidência suficiente.
- `APROVADO`: toda a exigência desse controle está comprovada pela evidência vinculada.
- `REPROVADO`: a execução observou falha no critério.
- `BLOQUEADO`: uma dependência externa ao controle impede executá-lo; registre o bloqueio e a evidência.
- `NÃO APLICÁVEL`: critério fora do escopo real, acompanhado de justificativa.

Não deixe pendente um comportamento integralmente comprovado. Ressalvas de outras funcionalidades não anulam uma aprovação individual; represente-as no controle que de fato as exige. Não reduza critérios para aprovar a tela. Exclua `NÃO APLICÁVEL` do denominador, mas relate sua quantidade e justificativas; pendentes, reprovados e bloqueados permanecem no denominador aplicável.

## Ambiente e eficiência

- Reutilize PostgreSQL, backend e frontend apenas após validar portas, processo/configuração quando disponíveis e health checks. Inicie apenas o serviço ausente ou inválido; não pare processos desconhecidos.
- Separe preparação/inicialização de ambiente da execução dos testes. Use scripts DEV existentes, que devem ser idempotentes e não recriar banco sem necessidade. Nunca use ambiente de produção.
- Registre duração por atividade relevante (preparação, migrations, inicialização/health, suítes). Se um comando não mostrar progresso verificável dentro do tempo esperado, interrompa com segurança, registre o estado e escolha uma verificação menor.
- Evite reinstalação, build e restart sem mudança ou necessidade. Se compilação ou inicialização for o gargalo, registre o tempo observado e resolva apenas dentro do escopo.
- Limite a três tentativas consecutivas tecnicamente distintas por causa raiz; registre a causa, as tentativas e as evidências. Classifique a pendência ou bloqueio conforme o caso, salve checkpoint e continue imediatamente pelos controles independentes.

## Estratégia de teste e conclusão

Use autenticação e PostgreSQL reais nos testes integrados quando aplicáveis. Prefira testes direcionados e parametrizados para variações equivalentes de campos, limites, perfis e regras. Não repita um teste aprovado sem mudança que possa afetá-lo ou instabilidade comprovada. Faça regressão completa quando uma alteração transversal a justificar e uma vez no marco final apropriado. Registre resultados efetivamente produzidos; não invente evidências nem conte tentativas interrompidas como aprovadas.

Homologação integral significa que **100% dos critérios aplicáveis** estão `APROVADO`, não que 100% das 42 seções geraram atividade nem que defeitos futuros são impossíveis. Enquanto houver controle aplicável pendente, reprovado ou bloqueado, registre o resultado como parcial ou não homologado, com progresso, SHA, pendências e próximo passo retomável. Não encerre apenas porque uma suíte passou; avance pelos controles aplicáveis e executáveis sem repetir etapas concluídas.

Em solicitação de implementação, validação ou homologação integral, a autorização abrange todas as atividades técnicas aplicáveis dentro do escopo e das permissões disponíveis. Após cada etapa, teste, checkpoint, relatório ou commit, identifique a próxima pendência executável e prossiga sem aguardar outra mensagem. Um bloqueio isolado não interrompe os controles independentes.

Antes da resposta final, confira se ainda há controles executáveis, regras implementáveis, defeitos corrigíveis ou testes necessários independentes de bloqueios. Continue enquanto houver trabalho tecnicamente viável. Considere o trabalho concluído quando funcionalidades e regras aplicáveis estiverem implementadas e verificadas, defeitos classificados ou resolvidos, controles executáveis avaliados, testes e regressão final apropriada concluídos, evidências registradas e alterações versionadas. Se uma limitação incontornável impedir a conclusão, esgote os controles independentes, registre as tentativas e emita parecer parcial ou NO-GO; se a plataforma interromper a execução, deixe checkpoint retomável.

## Evidências, checkpoint e entrega

Reutilize a estrutura oficial do repositório, sem criar trilha paralela. Atualize matriz e checkpoint após cada lote estável e antes de pausar ou trocar ambiente. Preserve evidências anteriores, registre sua origem/condições e mantenha segredos, cookies e sessões fora do Git. Revise o diff e o status antes dos commits; não inclua arquivos gerados ou não relacionados.

Entregue um resumo com escopo, seções aplicáveis/não aplicáveis, controles aprovados e pendentes, testes e durações, defeitos e correções, bloqueios, estado do checkpoint e Git/remote. O parecer deve corresponder às evidências e distinguir homologação DEV de HML/PRD.
