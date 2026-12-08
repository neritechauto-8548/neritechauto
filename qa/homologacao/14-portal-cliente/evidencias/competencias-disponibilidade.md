# Competências e disponibilidade do executor — lote L4

Verificação realizada em 08/12/2026. `skills__list` do executor não retornou skills globais. As skills abaixo estavam carregadas a partir do repositório, com suas fontes/versões registradas; isso não equivale a instalação global do executor.

| Competência solicitada | Disponibilidade | Uso nesta etapa / limite |
|---|---|---|
| `$neritech-portal` v2.0.0 | Disponível em `.agents/skills/neritech-portal` | Retomada do checkpoint, regra de preservar a matriz, uso de endpoints reais, E2E e status parcial. |
| `$neritech-design` v1.1.0 | Disponível em `.agents/skills/neritech-design` | Tokens DS, revisão visual clara/escura, sem declarar DS integralmente aprovado. |
| OpenAI Build Web Apps — frontend testing/debugging v0.1.2 | Skill local copiada de fonte oficial MIT em `.agents/skills/frontend-testing-debugging` | Aplicado Playwright em browser real e depuração focada do smoke. Plugin browser não estava disponível; fallback Playwright autorizado foi usado. |
| shadcn/ui | Skill upstream em `.agents/skills/shadcn`, commit `c666d3cf934de461faf5ebfb24717cf06ab3bbd5`, MIT | Reuso dos componentes `Card`, `CardContent`, `CardHeader`, `CardTitle` e `Button` já existentes; sem executar CLI remoto nem adicionar dependências. |
| Vercel React Best Practices v1.0.0 | Skill local, commit upstream `5a37a6329fbad3666c3207392a6a7c0110e92efb`, MIT | Regra `async-parallel`: quatro consultas independentes do Início permanecem em `Promise.all`. |
| Vercel Web Interface Guidelines | Regras oficiais em snapshot local, commit `434b7f91364665f2f733b310ec54809bf8f37937`, MIT | Revisão visual das rotas e correção de campos que não respeitavam o tema. |
| OpenAI Product Design | Plugin catalogado, mas `installed:false` | Material oficial foi consultado; plugin não estava disponível no executor nesta execução. Sem alegar uso do runtime do plugin. |
| Frontend Design | Não localizado como skill/plugin oficial disponível no catálogo do executor | A análise de interface usou `$neritech-design`, guias Vercel e revisão de capturas. |
| UX Research | Não disponível como skill/plugin de pesquisa; sem fonte de entrevistas/testes com clientes | Nenhuma pesquisa com clientes foi simulada. Inspeção heurística não é reportada como pesquisa de usuários. |
| Design Audit / Design QA | Não disponíveis como runtimes separados | A auditoria foi conduzida pela skill local `$neritech-design` e evidência Playwright limitada; não representa homologação integral. |
| Figma | Skills Figma aparecem no catálogo Cloud | Sem arquivo ou link Figma fornecido; não necessário para comparar nesta correção. |
| Acessibilidade / qualidade web | Sem skill standalone global; checklist WCAG 2.2 AA local e regras Next/Vercel disponíveis | Smoke cobre foco/rotas e contraste seletivo, não leitura de tela, forced-colors ou zoom 200%; CT-UI-006/007 continuam pendentes. |

As quatro skills oficiais locais complementares e a skill OpenAI acima são rastreadas em `uso-competencias.csv`. A ausência de alguns runtimes não bloqueou a correção, mas também não foi disfarçada como instalação ou validação deles.

## Revalidação L6 — Portal, 08/12/2026

| Competência | Estado confirmado nesta execução | Uso e limite |
|---|---|---|
| `$neritech-portal` v2.0.0 / `$neritech-design` v1.1.0 / `$neritech-auto` v1.3.1 | Skills locais presentes e lidas no checkout | Retomada do checkpoint e decisões DS; metodologia 42 seções aplicada ao controle do lote. |
| Vercel Web Design Guidelines v1.0.0 | Skill local presente; upstream fixado no commit `434b7f91364665f2f733b310ec54809bf8f37937`; `references/command.md` lido | Revisão visual dos sete destinos nos dois temas e critério de foco/contraste. |
| Vercel React Best Practices v1.0.0 | Skill local presente; `rules/async-parallel.md` lido | Confirmado que requisições independentes do Início permanecem paralelas; sem mudança de lógica React neste lote. |
| shadcn/ui | Skill local e componentes locais presentes; guia de estilo lido | Correção CSS utiliza token semântico existente; nenhum CLI ou dependência remota foi executado. |
| OpenAI Build Web Apps / frontend testing-debugging v0.1.2 | Skill local copiada de fonte oficial disponível; runtime/plugin Browser não apareceu na sessão | E2E em Chromium/Playwright foi a alternativa prevista e ficou registrada. |
| OpenAI Product Design | Plugin oficial encontrado no catálogo como disponível, `installed:false` | Sugestão de conexão necessária exibida porque o responsável pediu sua instalação. O runtime ainda não está disponível; não foi alegado seu uso. |
| OpenAI Frontend Design; UX Research; Design Audit; Design QA | Skills/runtimes separados não apareceram no executor | Guias e inspeção da `$neritech-design` foram usados; nenhuma pesquisa com usuários foi simulada. |
| Figma | Plugin conectado e ferramentas disponíveis | Nenhum arquivo/link Figma foi fornecido; comparação com arquivo Figma não se aplica ao lote. |
| Acessibilidade / qualidade web | Sem skill standalone do executor; Vercel guidelines e metodologia local disponíveis | Contraste Playwright e inspeção visual parciais; zoom nativo 200%, leitor de tela e `forced-colors` continuam pendentes. |

`skills__list` do executor retornou zero skills globais. Os guias listados como locais estão disponíveis somente no checkout do repositório; essa distinção não foi tratada como instalação global.
