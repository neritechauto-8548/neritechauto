# SIT-E02 — Design System, cabeçalho e rodapé

**Data:** 10/12/2026
**Aplicação:** APP-002 — Site Institucional e Comercial (`landpage/`)
**Branch:** `neritech/master`
**Base Git:** `b9ecc9ba1ce61b8f6551e0f2d126e6e1eaef2b9a`
**Ambiente:** DEV local, preview otimizado isolado em `http://127.0.0.1:3018`
**Resultado:** PARCIALMENTE HOMOLOGADA — 62/68 controles aplicáveis (91,18%).
**Parecer:** NO-GO para encerrar SIT-E02 ou iniciar SIT-E03.

## Escopo e limites

A execução cobre somente o Design System aplicado ao chrome compartilhado do Site, o cabeçalho, o rodapé e a retirada técnica do Blog aprovada na SIT-E01. As nove páginas do escopo vigente (cinco centrais e quatro jurídicas) foram validadas; o cabeçalho é compartilhado e o rodapé segue o comportamento preexistente, que o omite em `/teste-gratis`. Essa exceção foi preservada para não alterar a jornada de trial. Textos jurídicos e conteúdos individuais não foram reescritos; preços, limites de planos, trial, OTP, provisionamento, Stripe e demais jornadas comerciais não foram alterados. As rotas auxiliares `/bem-vindo`, `/email` e `/validar-telefone` foram preservadas e redirecionam a `/teste-gratis`.

O pedido explícito de 10/12/2026 autorizou esta execução em `neritech/master`. Essa autorização vale apenas para SIT-E02; não representa aprovação de DOC-GATE global nem libera SIT-E03. Nenhuma página HML/PRD foi acessada e a SIT-E03 não foi iniciada.

## Melhorias entregues

- Consolidados `ReferenceHeader`/`SiteHeader` e `ReferenceFooter`/`SiteFooter` na estrutura compartilhada `ReplicaChrome`, com navegação consistente nas nove páginas.
- Aplicado o menu aprovado: Funcionalidades, Planos e preços, Sobre nós, Entrar e Teste grátis. O logotipo volta à Home; Teste grátis aponta para `/teste-gratis`; Entrar resolve para o destino SaaS DEV `http://127.0.0.1:4200/auth/login`.
- Ajustados estados ativo, hover, pressed, foco visível, link para pular ao conteúdo, menu móvel, retorno de foco e alvos táteis de 44 px.
- Implementados Claro, Escuro e Sistema. Sistema é o padrão; acompanha alterações do SO; escolhas explícitas prevalecem e persistem quando o armazenamento está disponível; fallback Claro funciona sem `matchMedia`; a troca continua funcional com localStorage indisponível.
- Aplicados Inter para UI e Manrope institucional em arquivos de fonte locais; Tabler Icons configurado no projeto. Os tokens oficiais DS-16.1 do tema escuro foram respeitados; a identidade institucional clara permanece separada da cor de ação.
- Rodapé organizado em navegação institucional, informações jurídicas e CTA. Não apresenta Blog, WhatsApp ou dados empresariais fictícios.
- Removidas as rotas `/blog` e `/blog/[id]`, lista e conteúdo editorial exclusivos, imagens exclusivas, módulo/arquivos do Blog, referências de navegação e entradas correspondentes no sitemap. As quatro URLs antigas conhecidas respondem 404 com a página própria de não encontrado.
- Preservados logotipos e componentes compartilhados usados pelas páginas vigentes. O inventário de arquivos alterados está no diff do commit publicado.

## Catálogo e resultado dos controles

A matriz contém os 64 controles canônicos do Design System (`L-01.01`–`L-16.04`) e os 12 controles LP que já estavam atribuídos à SIT-E02: **76 identificadores únicos**. Os oito N/A justificados ficam fora do denominador. Controles pendentes e bloqueados permanecem no denominador.

| Status | Quantidade | Percentual dos aplicáveis |
| --- | ---: | ---: |
| Aprovado | 62 | 91,18% |
| Pendente | 4 | 5,88% |
| Bloqueado | 2 | 2,94% |
| Reprovado | 0 | 0,00% |
| Não aplicável | 8 | fora do denominador |

**Denominador aprovado:** 76 controles únicos − 8 N/A justificados = **68 aplicáveis**.
**Conclusão comprovada:** 62 ÷ 68 = **91,18%**.

**Pendentes:**

- `L-06.04` — validar texto longo, ampliação de texto e zoom real de 200%/400% com reflow.
- `L-14.04` — concluir revisão integral de microcopy do chrome e avaliação manual com tecnologia assistiva.
- `LP-01.02` — não há canal humano de suporte aprovado disponível para registrar no Site.
- `LP-11.04` — axe e teclado passaram; falta teste manual com leitor de tela e zoom/reflow real.

**Bloqueados:**

- `LP-09.02` — o responsável ainda não forneceu/aprovou o número comercial oficial de WhatsApp. Nenhum número foi inventado ou publicado.
- `LP-09.04` — o link acessível e o destino dependem do número oficial; não há link inválido no Site.

**Não aplicáveis:** `L-03.01`–`L-03.04` (paleta de feedback de domínio não utilizada pelo chrome compartilhado); `L-13.01`–`L-13.03` (estados de dados, formulários e recuperação fora do chrome); `L-14.02` (formatação de dados de negócio/data/moeda não usada no cabeçalho ou rodapé). A justificativa individual consta na matriz.

O parecer de saída exigido pelo pedido é **não concluído**: o bloqueio LP-09.02, sua dependência LP-09.04 e as pendências de acessibilidade/microcopy impedem alcançar 100%. Não há aprovação presumida.

## Verificações e evidências

| Verificação | Resultado | Evidência |
| --- | --- | --- |
| Build Next.js no candidato isolado DEV | Aprovado; manifesto final sem rotas do Blog | build final da cópia isolada descrita em `evidencias/validacao-tecnica.md` |
| TypeScript | `tsc --noEmit` aprovado | `evidencias/validacao-tecnica.md` |
| Lint / unitários | Não configurados no `landpage/package.json`; não há scripts de lint ou unit test | `evidencias/validacao-tecnica.md` |
| Playwright/Chromium | **147/147 checks aprovados, 0 falhas** | `evidencias/playwright-summary.json` e `playwright-smoke.mjs` |
| Rotas e layout | 9 páginas × 8 larguras (320, 375, 390, 768, 1024, 1280, 1440, 1920 px); sem overflow horizontal | `evidencias/playwright-summary.json` |
| Remoção do Blog | `/blog` e os três slugs históricos respondem 404; sitemap e links não contêm Blog | `evidencias/playwright-summary.json` |
| Rotas auxiliares | As três redirecionam para `/teste-gratis` | `evidencias/playwright-summary.json` |
| Temas e interações | Claro/Escuro/Sistema, persistência, SO, fallback, storage indisponível, menu, foco, navegação e tokens hover/pressed aprovados | `evidencias/playwright-summary.json` |
| axe-core | 4 combinações desktop/mobile × claro/escuro; zero violações e zero regras incompletas | `evidencias/axe-*.json` |
| Capturas reais | Cabeçalho e rodapé desktop/mobile em Claro/Escuro; baseline e regressões desktop/mobile | `evidencias/*.png` |
| Recursos visuais | Sem imagens externas novas; logotipos de marca preservados, fontes locais e licenças verificadas | `evidencias/ativos-e-licencas.md` |

O plugin Browser não estava disponível; por isso, a validação renderizada foi executada com Playwright e Chromium instalado, no preview local otimizado. Esse preview é DEV e não foi publicado. O app de desenvolvimento existente em `:3000` apresentou falha de hidratação/HMR; não foi usado como evidência de interação. Nenhum servidor HML/PRD foi consultado.

A automação de acessibilidade não substitui avaliação humana. Não foi executado leitor de tela real nem zoom de navegador 200%/400%; esses itens permanecem pendentes, mesmo sem violações axe e com viewport de 320 px aprovada.

## Aplicabilidade das 42 seções

O catálogo `catalogo-42-secoes.md` reconcilia as seções da metodologia. Seções aplicáveis estão mapeadas aos mesmos identificadores LP/DS da matriz; as seções metodológicas não são controles adicionais e não são contadas duas vezes. Dados, permissões, banco, integrações transacionais e funções fora do escopo estão justificadas como N/A. A seção 33 é limitada a origem/carregamento local de fontes e ícones; não se declara homologação de Core Web Vitals. A seção 34 se restringe ao bloqueio LP-09.02/LP-09.04.

## Commits e documentação oficial

- Base observada: `b9ecc9ba1ce61b8f6551e0f2d126e6e1eaef2b9a`.
- Commit/push SIT-E02: registrado no histórico Git da branch e na atualização oficial do Plano Mestre após publicação.
- Atualizados neste lote: Site (`landpage/`), evidências e matriz SIT-E02; checkpoint principal da homologação do Site.
- Alterações de Backoffice e Portal que já estavam no workspace foram preservadas e não integram este lote.

## Parecer final

**SIT-E02 parcialmente homologada em DEV; 91,18% comprovados; encerramento documental NÃO aprovado.** Os itens independentes do número de WhatsApp foram executados e registrados. Para fechar, é necessário aprovar o canal humano de suporte, fornecer e aprovar o número oficial do WhatsApp e executar as verificações manuais de zoom/reflow e tecnologia assistiva. Só então os controles pendentes/bloqueados podem ser reavaliados. SIT-E03 permanece sem início.
