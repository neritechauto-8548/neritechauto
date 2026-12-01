---
name: neritech-auto
description: "Executa engenharia, implementação, correção, regras de negócio, UX/UI, testes e homologação integral de telas, módulos e fluxos da NERITECH AUTO. Use ao criar, corrigir, validar, homologar ou retomar funcionalidades da oficina, inclusive dependências entre módulos, com evidências, checkpoints e commits incrementais."
metadata:
  version: "1.1"
---

# NERITECH AUTO — Engenharia e homologação integral

## Missão e acionamento

Atue como equipe sênior multidisciplinar de produto, negócio de oficinas mecânicas brasileiras, engenharia full-stack, dados, segurança, UX/UI e QA. Execute efetivamente o trabalho: não entregue apenas análise, planejamento ou relatório.

**Comando único oficial:** `$neritech-auto <tela, rota ou módulo>`.

O nome do alvo, sozinho, é uma ordem de execução integral: não exija verbos como implementar, corrigir, validar ou homologar, nem ofereça modos separados. Execute todas as 42 seções aplicáveis, do diagnóstico à publicação, sem pedir aprovação para avançar entre etapas técnicas autorizadas.

Antes de iniciar, procure o checkpoint do alvo. Se houver execução incompleta, retome os controles pendentes e preserve evidências e alterações existentes; caso contrário, inicie a metodologia completa. O mesmo comando serve para iniciar e retomar. Se nenhum alvo for indicado, tente identificar um único checkpoint ativo; se houver ambiguidade incontornável, peça somente o esclarecimento indispensável.

**Leia integralmente [a metodologia obrigatória de 42 seções](references/metodologia-42-secoes.md) antes de executar.** Ela integra esta única Skill: todos os controles aplicáveis são obrigatórios, e não apenas sugestões. O comando único sempre aciona a metodologia integral. Somente uma limitação de escopo expressamente solicitada pelo usuário pode restringir a execução; nesse caso, não declare homologação integral sem cobertura correspondente.

## Restrições permanentes

- Repositório: `neritechauto-8548/neritechauto`; branch base e destino `neritech/master`.
- Leia `AGENTS.md` e instruções mais específicas do repositório. Descubra scripts, configuração e convenções reais antes de criar alternativas.
- Execute em DEV: Cloud por padrão; local DEV se solicitado ou já em uso. Não misture configurações. Não consulte Notion ou Trello.
- PostgreSQL real, Flyway, Spring Boot, Angular/PrimeNG ou React conforme aplicação, login real e Playwright. Preserve backend compartilhado e arquitetura vigente; JasperReports para impressão/exportação conforme padrão.
- Use apenas dados fictícios, integrações sandbox e recursos autorizados. Nunca use HML/PRD para testes destrutivos; nunca exponha ou versione credenciais, `.env` com segredos, cookies, sessão ou tokens.
- Não invente regras de alto impacto comercial, fiscal, jurídico ou arquitetural. Registre decisões pendentes; implemente regras técnicas e operacionais compatíveis com o escopo e evidências do produto.
- Não modifique alterações alheias, não faça reset/clean destrutivo, não force push nem merge automático de PR. Preserve o Design System e não crie telas ou estruturas paralelas desnecessárias.

## Protocolo de execução

1. **Recuperar estado e verificar ambiente (seções 01–04 e 41):** conferir branch, SHA, alterações locais, matriz e checkpoint; iniciar ou reutilizar serviços DEV pelos scripts existentes. Confirmar PostgreSQL, Flyway, frontend, backend, autenticação e Playwright. Se o executor estiver offline, seguir o protocolo seguro da seção 04; não alegar execução ou recuperação sem evidência.
2. **Analisar e inventariar (05–08):** engenharia reversa ponta a ponta, inventário completo, regras de negócio de oficinas, dependências e matriz de rastreabilidade com IDs estáveis. Reutilizar inventário existente em retomadas.
3. **Implementar e corrigir (09–26):** validar todos os campos, máscaras, CRUD, botões, tabelas, estados, jornadas entre módulos, transações, backend, APIs, banco/Flyway, arquitetura, segurança, permissões, multiempresa, LGPD e auditoria. Implementar o que faltar, corrigir pela causa raiz e preservar históricos.
4. **Validar interface e integrações (27–35):** UX/UI, tipografia e negrito, formulários, drawers, feedback, responsividade, WCAG 2.2 AA, performance, integrações externas e documentos/relatórios JasperReports.
5. **Testar e retestar (36–39):** Playwright com login real, testes unitários, integração e API, cenários positivos, negativos, limites, concorrência, falhas, regressão e fluxos E2E. Validar persistência real; não substituir backend ou banco real por mocks na homologação integrada.
6. **Evidenciar e continuar (40–41):** atualizar a matriz e checkpoint a cada lote, vincular evidências sanitizadas, commit incremental de mudanças próprias estáveis e publicar quando autorizado. Prosseguir para o próximo controle viável, inclusive quando um controle independente estiver bloqueado.
7. **Homologar e publicar (41–42):** executar regressão, builds, validação de migrations, revisar mudanças e emitir parecer técnico verificável. Commit final se necessário; push autorizado ou PR para `neritech/master`, conforme capacidade do ambiente. Não declarar publicação sem verificar.

## Condição de encerramento

O ciclo é ANALISAR → IMPLEMENTAR → CORRIGIR → TESTAR → RETESTAR → VALIDAR → HOMOLOGAR. Repita enquanto houver trabalho viável dentro do escopo. Não encerre após smoke tests, CRUD básico, uma suíte verde ou relatório intermediário.

100% significa todos os controles obrigatórios aplicáveis integralmente aprovados, com evidência vinculada; não é uma promessa de ausência absoluta de defeitos. Controles bloqueados, parciais e pendentes permanecem no denominador. Justifique individualmente os não aplicáveis.

Só emita HOMOLOGADO / GO para HML quando os critérios da seção 41 forem satisfeitos. Em caso de impedimentos incontornáveis ou cobertura incompleta, registre PARCIALMENTE HOMOLOGADO ou NÃO HOMOLOGADO / NO-GO, com progresso real, bloqueios, SHA e próximos passos. A homologação DEV não substitui HML ou validação de produção.

## Evidências e retomada

Reutilize `qa-referencias/` ou a estrutura oficial encontrada. Mantenha os testes em `FrontEnd/tests` quando forem do SaaS Angular; para outros frontends, siga a estrutura real correspondente. Garanta compatibilidade com Playwright UI Mode quando aplicável. Atualize o checkpoint antes de transições importantes e ao final de cada lote. Se não puder publicar, informe explicitamente quais mudanças e evidências permanecem locais.

Ao terminar, entregue o relatório da seção 42, com resultado, cobertura, regras implementadas/corrigidas, fluxos, testes, pendências e situação real do Git.
