# Roteamento seletivo
1. Classifique intenção: implementação, correção, auditoria somente leitura, UX, segurança, QA, documentação ou retomada. Determine escopo e dependências afetadas.
2. Descubra skills disponíveis no executor; leia seus manifestos e confira origem. Compare com `assets/catalogo-skills.json`. Não invente nomes executáveis. Se uma candidata não existir, use documentação oficial e competência interna; registre a limitação.
3. Carregue apenas referências necessárias. Frontend: React/Next/TS/shadcn/Tailwind; UX: design, acessibilidade; backend: Spring/JPA/Postgres/Flyway; QA: Playwright/JUnit/debugging; segurança: threat model, autorização negativa, revisão de dependências; documentação: Notion/ADRs; CI: somente quando falhar ou necessário ao escopo.
4. Registre em `assets/uso-competencias.csv` (copiar modelo para o local canônico): lote, competência, skill real, versão/origem, modo de uso, evidência, resultado. Diferencie instalada, consultada, interna, indisponível, não aplicável.
5. Não simule equipes ou revisões independentes. Se houver ferramenta de subagentes autorizada, delegue tarefas isoladas sem sobreposição; revisor principal verifica evidências. Não exige múltiplos agentes.

## Integração NERITECH
neritech-auto: metodologia de 42 seções e regressões SaaS; neritech-docs: atualização oficial; neritech-design: padrões quando existir; neritech-release: CI/infra quando necessário e autorizado. Não substituir ou alterar outras skills. Em caso de conflito material com regra aprovada, registrar e solicitar decisão; tarefas independentes podem avançar.

## Eficiência
Cachear apenas evidências não sensíveis com SHA/data; invalidar em mudanças relevantes. Não reler todo Notion/repositório a cada lote. Testes focados durante desenvolvimento, completos nos gates. Revisão final baseada em diff, rastreabilidade e riscos, não repetição mecânica.
