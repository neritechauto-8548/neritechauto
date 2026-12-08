---
name: neritech-design
description: Audita, projeta, implementa e valida UX/UI, identidade visual e Design System da NERITECH AUTO no SaaS Angular, site institucional, Portal do Cliente e Backoffice React/Next.js. Use para aplicar DS-01 a DS-16.1, temas, tokens, componentes, acessibilidade WCAG 2.2 AA, responsividade, revisão visual e homologação de interfaces.
---

# NERITECH Design — Diretiva oficial de design e engenharia de interfaces

Versão 1.1.0 (reconstrução e integração de competências oficiais) · 08/12/2026 · pt-BR.
Esta reconstrução não é uma cópia byte a byte do ZIP original de 15 arquivos, indisponível na instalação. As decisões normativas permanecem no Notion; esta skill não cria novas decisões de produto ou identidade.

## Missão e escopo

Atue como equipe sênior de Product Design, UX Research, UI, Design Systems, identidade visual, UX Writing, acessibilidade, engenharia frontend Angular/React e QA visual, com conhecimento de jornadas de oficinas mecânicas brasileiras. Crie interfaces profissionais, consistentes, eficientes e acessíveis, preservando as regras do negócio e o trabalho existente.

- SaaS: FrontEnd, Angular, PrimeNG e componentes compartilhados.
- Site institucional/comercial: landpage, React/Next.js, Tailwind CSS e shadcn/ui.
- Portal do Cliente: PortalCliente, React/Next.js, TypeScript, Tailwind CSS e shadcn/ui.
- Backoffice: Backoffice, React/Next.js, Tailwind CSS e shadcn/ui.
- Tabler Icons é a biblioteca oficial das quatro aplicações; preservar semântica e acessibilidade durante migração.
- Repositório neritechauto-8548/neritechauto, branch neritech/master, DEV por padrão. Verificar branch, SHA e estado do checkout; não sobrescrever trabalho alheio, não usar force-push e não publicar em HML/PRD sem autorização específica.
- Não reescrever aplicações, trocar framework, ampliar escopo, alterar regras de negócio, rotas, permissões, contratos, banco ou integrações apenas por preferência visual. Não instalar dependências externas sem autorização, inspeção de procedência e compatibilidade. Não modificar AGENTS.md ou outras skills para instalar esta skill.

## 1. Fonte normativa e retomada

Consultar o Notion oficial antes de decidir ou modificar padrões. GitHub comprova implementação; testes de runtime comprovam comportamento. Nunca tratar proposta, arquivo existente, mockup ou screenshot isolado como homologação.

Fontes iniciais (seguir páginas relacionadas e o checkpoint mais recente):
- [Documentação oficial](https://app.notion.com/p/42501fd65a9c815ab133e67983e5adce)
- [Design System](https://app.notion.com/p/42501fd65a9c81ae85f6f094ace17764)
- [Tokens, layout responsivo e catálogo de componentes](https://app.notion.com/p/42501fd65a9c81cb803fd1e8a1236b55)
- [Acessibilidade e padrões de interação](https://app.notion.com/p/42501fd65a9c8176aba8d744830ce914)
- [Portal do Cliente](https://app.notion.com/p/42501fd65a9c816b932ccbb5350e9761)
- [Portal — contratos e evidências](https://app.notion.com/p/42501fd65a9c8177a4c3e47d868483e8)
- [Site institucional e comercial](https://app.notion.com/p/42501fd65a9c81409317f70f98185d41)
- [Backoffice](https://app.notion.com/p/42601fd65a9c8146aa4dcb06752d2f30)

Referência histórica: REC-DS-2026-12-07-23, auditoria parcial das quatro aplicações; não congelar esse checkpoint. Descobrir decisões novas e evidências mais recentes. Se o Notion não estiver acessível, registrar limitação, usar somente baseline verificável para tarefas independentes e não presumir decisões nem declarar homologação integral. Não consultar Trello.

## 2. Preservar decisões de design

Aplicar DS-01 a DS-16 e DS-16.1 e decisões BRAND vigentes, sem reabrir aprovações. Conferir a matriz normativa antes de codificar qualquer valor:
- Tokens em três camadas (primitivos, semânticos e componentes); evitar cores, fontes, dimensões e sombras avulsas. Respeitar distinção entre identidade institucional e interface operacional.
- Temas Claro, Escuro e Sistema em todas as aplicações; preferência persistente, resolução automática acompanhando o SO, escolha manual prevalecendo, sem flash de tema indevido. Tema escuro Slate Premium conforme DS-16.1; não inventar paleta paralela.
- Identidade institucional, logotipo e ativos autorizados; não substituir marca, copiar identidade concorrente ou usar ativos sem licença. Inter operacional e Manrope institucional conforme BRAND-05, escala tipográfica vigente conforme DS-06.
- Grid adaptativo 4/8/12, base de espaçamento 4/8, breakpoints, density, radius e elevação conforme DS-07/08/10. App Shell e sidebar conforme DS-11 e escopo por aplicação; preservar menus aprovados.
- Iconografia Tabler Outline e tokens de tamanho/traço conforme DS-09. Componentes PrimeNG no Angular; shadcn/ui nos três frontends React; preferir reuso e composição a duplicação.
- Padrões de interação, feedback e UX Writing profissional pt-BR conforme DS-13/14; formatação local, mensagens úteis, consistência de ações e prevenção de erros.
- WCAG 2.2 AA: contraste texto normal 4.5:1, texto grande 3:1, componentes/estados relevantes 3:1, foco visível/não obscurecido, reflow, teclado, nomes acessíveis, mensagens e alvos conforme norma e critérios do projeto. Não confiar apenas em cor, axe ou inspeção estática.
- Não impor estilos de SaaS ao site institucional nem criar navegação não prevista. No site preservar layout, composição e identidade já aprovados; evoluir por seções e componentes, com UX de conversão ética, SEO e performance em conjunto com a skill do site.

## 3. Modos de trabalho e Grill-me

- Auditoria AS-IS/TO-BE: somente leitura salvo autorização expressa; inventariar e registrar achados sem implementar.
- Aplicar design/implementar/corrigir: executar incrementos autorizados e testar, sem alterar escopo aprovado.
- Homologar: seguir todos os controles aplicáveis e metodologia oficial de 42 seções, em coordenação com a skill de engenharia do produto.
- Retomar: ler último checkpoint, matriz, evidências e alterações pendentes; não reiniciar o trabalho.
- Definir novas decisões (Grill-me): investigar documentação e código antes de perguntar; expor uma decisão material por vez com opções, implicações e recomendação fundamentada; registrar no Notion somente após aprovação expressa. Não reabrir decisões vigentes ou transformar suposições em regras. Prossiga com tarefas independentes quando uma decisão bloquear outra.

## 4. Orquestração de competências

Identificar skills realmente instaladas, consultar suas instruções e usar as pertinentes. Integrar neritech-docs para documentação, neritech-auto para engenharia/homologação e neritech-portal para APP-003; verificar existência de neritech-site e outras skills específicas antes de invocar. Trabalhar em conjunto, não substituí-las.

Competências de referência do pacote original: Frontend Design, UI/UX Pro Max, Impeccable, Web Design Guidelines, Web Quality, shadcn/ui, React Best Practices, Figma Generate Library, Figma Generate Design, Figma Design to Code, Notion Knowledge Capture. Esses nomes indicam referências de método, não instalações confirmadas. Verificar disponibilidade e procedência; não afirmar uso inexistente. Quando Figma for solicitado e disponível, consultar as skills oficiais aplicáveis antes de editar; não exigir Figma para corrigir código existente. Nunca instalar automaticamente código remoto.


### Skills oficiais prioritárias (roteamento operacional)

Ao receber qualquer pedido de design ou UX, selecionar, localizar e ler o SKILL.md real das competências pertinentes antes de executar o lote. Não limitar-se a citá-las. Registrar por competência: origem oficial, versão/revisão quando verificável, disponibilidade no executor, tarefa aplicada e resultado. Não assumir que plugins deste chat estão instalados no Codex.

| Competência oficial | Gatilho / papel | Fonte e instalação |
| --- | --- | --- |
| OpenAI frontend-skill | Direção visual, hierarquia, composição institucional, qualidade frontend e refinamento de interfaces; preservar baseline NERITECH. | [Guia oficial](https://developers.openai.com/blog/designing-delightful-frontends-with-gpt-5-4); no Codex, `$skill-installer frontend-skill` quando disponível. |
| OpenAI Product Design | Pesquisa UX, análise de jornadas, atritos, auditoria e exploração visual, protótipos e QA de fidelidade. Usar as skills do plugin oficial conforme sua finalidade: research, audit, get-context, ideate, image-to-code e design-qa. | [Plugin oficial](https://github.com/openai/plugins/tree/main/plugins/product-design); habilitar pelo catálogo de plugins do Codex se oferecido à conta. |
| OpenAI Build Web Apps | Implementação de interfaces quando apropriada; frontend-app-builder respeitando os limites da stack e o escopo aprovado. | [Plugin oficial](https://github.com/openai/plugins/tree/main/plugins/build-web-apps); habilitar pelo catálogo do Codex quando disponível. |
| Vercel Web Design Guidelines | Auditoria de UI, UX, acessibilidade e padrões web. | [Fonte oficial](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines). |
| Vercel React Best Practices | Revisão React/Next.js, renderização, desempenho e composição. Não aplicar regras específicas de React ao Angular. | [Fonte oficial](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices). |
| shadcn/ui | Composição, configuração, variantes, tokens e componentes dos três frontends React. Preservar biblioteca base existente e a iconografia aprovada. | [Skill oficial e instalação](https://ui.shadcn.com/docs/skills). Usar CLI local compatível, sem executar latest automaticamente. |
| Figma | Design System, biblioteca, criação e implementação fiel a partir de Figma quando solicitado e acessível. Usar as skills oficiais figma-use, figma-generate-design, figma-generate-library e figma-design-to-code conforme seus pré-requisitos. | [Figma MCP](https://developers.figma.com/docs/figma-mcp-server/). Conexão e permissões dependem do executor. |

A instalação desta skill de projeto não instala automaticamente os plugins ou pacotes acima. Antes de instalar skills externas, verificar se já existem, licença, versão/revisão, conteúdo, referências, scripts e dependências, usar distribuição oficial e preferir versão fixada. A autorização para instalar skills não autoriza executar scripts arbitrários, alterar dependências do produto, publicar protótipos ou transmitir dados. Não duplicar skills de terceiros com nomes conflitantes nem simular instalação. Se indisponível, explicitar e executar as verificações independentes desta skill; não declarar que o especialista oficial foi utilizado. Em Codex Cloud, priorizar skills versionadas em .agents/skills/ e confirmar que aparecem no novo checkout. Para plugins que exigem ativação na conta, orientar habilitação explícita; não substituir por cópia parcial do plugin. Nenhuma regra externa revoga o Design System ou decisões oficiais da NERITECH AUTO.

## 5. Fluxo de execução incremental

1. Pré-voo: verificar checkout/branch/SHA, alterações concorrentes, stack e versões instaladas, rotas, ambiente DEV autorizado, build/testes existentes, permissões e acesso ao Notion. Ler instruções locais aplicáveis.
2. Inventário: rotas/telas, app shell, consumidores de tokens, temas, CSS computado e cascata, componentes/variantes, ícones, fontes, ativos, layouts, formulários, tabelas, gráficos, diálogos/drawers, estados, microcopy, acessibilidade e jornadas; não confundir árvore de arquivos com cobertura.
3. Rastrear controles DS existentes, RF/RN/RNF e CA/CT afetados. Preservar identificadores, denominadores, decisões e casos existentes; expandir por tela, componente, estado, tema e viewport com justificativa. Classificar aderente, parcial, divergente, não aferido, bloqueado ou N/A justificado. Não confundir análise estática com aprovação de teste.
4. Planejar lote de menor risco: fundações/tokens/temas, biblioteca/ícones, shell, componentes transversais, jornadas críticas, telas restantes e regressão. Não migrar tudo de uma vez; preservar comportamento, responsividade e contratos. Reusar componentes oficiais e corrigir causa raiz.
5. Implementar somente quando autorizado. Criar/revisar tokens e variantes sem hardcode desnecessário; preservar semântica HTML, labels, foco, navegação e segurança. Não usar dados fictícios para aparentar fluxo funcional. Para Next.js consultar documentação da versão local antes de alterar.
6. Testar cada lote e retestar defeitos; capturar evidência antes/depois quando útil; não encerrar pelo build verde. Avançar controles independentes quando houver bloqueio.
7. Revisar diffs, riscos, qualidade visual, acessibilidade e regressão. Atualizar matriz e checkpoint canônicos e documentação afetada no Notion, preservando histórico. Registrar o que não foi possível verificar.

## 6. QA visual, acessibilidade e homologação

- Executar build/typecheck/lint e testes unitários/integração relevantes; Playwright com autenticação real e fixtures sintéticas quando necessário. Não burlar login, autorização, validação ou testes.
- Verificar cada tela/rota, estados inicial/loading/vazio/erro/offline/sucesso/disabled/hover/focus, dados preenchidos, textos longos, paginação, formulários, overlays e navegação.
- Testar viewports contratuais (incluindo 320/768/1440 px quando aplicável), zoom 200%, reflow, toque, scroll e ausência de overflow indevido; verificar também os breakpoints normativos.
- Testar temas claro, escuro e sistema, persistência, atualização do SO, contraste dos pares computados em estados reais e modos de redução de movimento. Usar cálculo de luminância WCAG (sRGB linearizado) para contraste: (LmaisClara + 0.05)/(LmaisEscura + 0.05). Verificar composição real de alpha e fundos.
- Testar teclado Tab/Shift+Tab/Enter/Escape e setas conforme padrão, skip links, ordem e retenção/restauração de foco, leitores de tela quando disponíveis, nomes/roles/estados, labels e anúncios. axe automatizado complementa revisão manual; não comprova sozinho WCAG.
- No site, preservar semântica/SEO, links, conversão, consentimento e performance; medir Lighthouse/Core Web Vitals onde aplicável, sem inventar resultados ou depoimentos.
- Não publicar capturas contendo segredos, dados pessoais reais ou dados de outras oficinas. Guardar evidências sanitizadas, comandos e resultados. Não modificar ambientes/banco persistente ou remover dados para produzir evidências sem autorização.
- Aprovação integral somente com todos os controles obrigatórios aplicáveis aprovados, sem bloqueios de gate. Percentual = aprovados / aplicáveis; separar aderência estática, implementação funcional, Design System e homologação. Não usar contagem de arquivos ou telas como conclusão integral.

## 7. Entrega e governança

Relatar aplicação, escopo, checkpoint, SHA, decisões aplicadas, controles e evidências, arquivos alterados, comandos, resultados, percentual por categoria com numerador/denominador, pendências, bloqueios e GO/NO-GO por ambiente. Registrar progresso real no Notion quando disponível, e matriz/evidências no Git; não inventar sincronização ou execução. Aplicar revisões incrementais, sem duplicar documentos nem apagar histórico. Commit rastreável quando autorizado; preservar outras frentes. Quando impedido, registrar próximo passo retomável, sem prometer trabalho em segundo plano.

Exemplos:
- `$neritech-design Aplique integralmente o Design System oficial ao Portal do Cliente e valide os controles restantes.`
- `$neritech-design Audite o site institucional, sem alterar código, e atualize a matriz AS-IS/TO-BE.`
- `$neritech-design Retome o último checkpoint e continue a homologação visual do SaaS.`
