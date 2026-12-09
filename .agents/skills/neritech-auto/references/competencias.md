# Roteamento de competências profissionais (sob demanda)

A neritech-auto coordena a entrega. Este arquivo não é uma lista de execução obrigatória. Escolha as competências pelo problema, tecnologia e risco; para cada uma escolhida, leia o SKILL.md real e as referências pertinentes. Não simule invocação, não percorra o catálogo inteiro, não duplique leitura nem encadeie skills recursivamente. Não confunda referência oficial com skill instalada. Regras aprovadas, autorização, segurança e critérios NERITECH prevalecem; uma orientação externa não autoriza troca de stack, deploy, rede com dados privados, instalação ou mudança de produto.

## Disponíveis no repositório

| Gatilho | Competência a aplicar |
|---|---|
| Defeito complexo ou regressão cuja causa não é óbvia | [diagnosing-bugs](../../diagnosing-bugs/SKILL.md), Matt Pocock: reprodução determinística, hipótese, correção e regressão. Use o limite de tentativas NERITECH; não instrumente PRD. |
| Comportamento novo ou regressão de regra com contrato verificável | [tdd](../../tdd/SKILL.md), Matt Pocock: teste de comportamento, red/green, uma fatia. Contratos e critérios já aprovados definem interfaces de teste; não reabra decisões nem convoque codebase-design/code-review por padrão. Não substitua teste integrado real por mock. |
| Qualquer alteração em superfície renderizada que precise de QA | [frontend-testing-debugging](../../frontend-testing-debugging/SKILL.md): Browser quando disponível, senão Playwright; executar ação real e verificar resultado, screenshot e regressão. |
| Componentes ou composição shadcn nas aplicações React | [shadcn](../../shadcn/SKILL.md): API, variantes, aliases e configuração da aplicação-alvo; sem download @latest, reinstalação ou preset não autorizado. |
| React/Next, renderização, dados ou desempenho afetados | [vercel-react-best-practices](../../vercel-react-best-practices/SKILL.md): apenas regras relacionadas; não aplicar ao Angular. |
| Auditoria visual de padrões web/acessibilidade | [vercel-web-design-guidelines](../../vercel-web-design-guidelines/SKILL.md): achados comprovados; não substitui QA real. |

## Competências oficiais adicionais, consultar somente se aplicáveis

Se a skill estiver realmente instalada no executor, leia sua versão compatível. Se não estiver, utilize a fonte pública oficial abaixo quando acessível, com as referências necessárias, sem instalar automaticamente e sem transmitir código, dados ou segredos. Se a fonte estiver indisponível, use documentação técnica compatível e declare a limitação quando material. Não atribua execução a skill ausente.

| Gatilho | Fonte profissional |
|---|---|
| Angular: formulário, componente, DI, rotas, HTTP, teste | [angular-developer, Angular Team](https://github.com/angular/skills/tree/cdb614e16fa124afbda1a5974395f5033ad116d9/angular-developer): verificar versão real antes de aplicar APIs; preservar PrimeNG e convenções NERITECH; sem upgrade automático. |
| PostgreSQL: SQL, schema, índices, locks, transações, isolamento | [supabase-postgres-best-practices](https://github.com/supabase/agent-skills/tree/c9be0e931b7930f7d02126d04774d904c381e7d7/skills/supabase-postgres-best-practices): regras SQL relevantes; usar Flyway e autorização Spring; não introduzir acesso direto do frontend ou RLS por inferência. |
| Nova interface ou redesign autorizado | [frontend-skill oficial OpenAI](https://developers.openai.com/blog/designing-delightful-frontends-with-gpt-5-4): composição, hierarquia e direção visual. Se instalado, ler SKILL.md real; caso contrário, aplicar orientação oficial. Não confundir com shadcn ou templates. |
| Comparação com design aprovado | [design-qa, Product Design OpenAI](https://github.com/openai/plugins/tree/main/plugins/product-design/skills/design-qa): somente se plugin e dependências disponíveis; caso contrário, comparar screenshot real à referência com frontend-testing-debugging. |
| Pedido explícito de segurança JS/TS ou homologação com esse escopo | [security-best-practices, OpenAI](https://github.com/openai/skills/tree/main/skills/.curated/security-best-practices): não cobre Java; não usar como certificação Spring. |
| Revisão de fronteiras de confiança, autenticação ou autorização transversal | [security-threat-model, OpenAI](https://github.com/openai/skills/tree/main/skills/.curated/security-threat-model), quando disponível; delimitar ativos, ameaças, controles e evidência. |
| Java/Spring Boot/Spring Security | [Spring Boot](https://docs.spring.io/spring-boot/), [Spring Security](https://docs.spring.io/spring-security/reference/), [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/). Usar versões do projeto, contratos, testes negativos por recurso/tenant e práticas oficiais; não alegar skill Java instalada. |

As competências acima são instrumentos, não substitutos da Definition of Done. Em uma tarefa simples, use apenas a técnica necessária. Em uma jornada completa, execute o fluxo real e combine as verificações de engenharia, design, segurança e persistência aplicáveis. Em homologação integral, reconcilie os controles da matriz e as 42 seções; sem aprovação automática por build verde. Registre evidências, não uma lista burocrática de especialistas.
