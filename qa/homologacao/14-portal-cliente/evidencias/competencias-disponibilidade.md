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
