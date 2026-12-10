# Evidências técnicas — SIT-E02

## Identificação do runtime

- Branch de trabalho: `neritech/master`; base `b9ecc9ba1ce61b8f6551e0f2d126e6e1eaef2b9a`.
- Build executado em cópia isolada do Site, com `APP_ENV=dev`; preview local `http://127.0.0.1:3018` e destino SaaS DEV `http://127.0.0.1:4200/auth/login`.
- Não houve acesso a HML/PRD nem publicação da aplicação.
- O ambiente Next em `127.0.0.1:3000` apresentou falha de hidratação/HMR e foi excluído da evidência interativa; o browser run usou o preview otimizado isolado.
- Browser plugin ausente. Foi usado Playwright com Chromium instalado, conforme a alternativa autorizada pela etapa.

## Build e tipo

- `APP_ENV=dev NERITECH_TRIAL_UI_TEST=true npm run build` — aprovado na cópia isolada.
- `./node_modules/.bin/tsc --noEmit` — aprovado.
- Manifesto do build inclui as páginas vigentes e não inclui `/blog` nem `/blog/[id]`.
- `landpage/package.json` não define scripts `lint`, `test`, `test:unit` ou equivalentes; lint e suíte unitária não foram alegados nem executados.
- Não houve alteração de backend, API, banco, migration ou integração transacional; testes dessas camadas não se aplicam a este escopo.

## Playwright e acessibilidade automatizada

Comando final, após incluir os três slugs de artigo conhecidos na remoção do Blog:

`SIT_E02_BASE_URL=http://127.0.0.1:3018 node qa/homologacao/15-site-institucional/sit-e02/playwright-smoke.mjs`

Resultado do JSON final: 147 checks aprovados, 0 falhas. O roteiro cobriu as nove páginas centrais/jurídicas em 320, 375, 390, 768, 1024, 1280, 1440 e 1920 px; cabeçalho, rodapé, links, destino DEV de Entrar, estado ativo, temas, menu móvel, foco, áreas de toque, hover/pressed, links legais, rotas auxiliares, sitemap e antigas URLs do Blog. Não foi observado overflow horizontal nas 72 combinações página/largura. Inter local carregou na Home em todas as larguras do roteiro.

Quatro execuções axe-core cobrindo WCAG 2.0 A/AA, 2.1 A/AA e 2.2 AA em desktop/mobile × Claro/Escuro: zero violações e zero regras incompletas. Arquivos: `axe-light.json`, `axe-dark.json`, `axe-mobile-light.json` e `axe-mobile-dark.json`.

## Limitações de validação humana

- Não foi realizado teste com leitor de tela real.
- Zoom real de navegador em 200%/400% não foi executado. O teste de viewport 320 CSS px não substitui essa evidência.
- Não foram produzidos dados de campo/Core Web Vitals nem um relatório Lighthouse; a seção 33 da metodologia foi limitada à origem/carregamento local dos ativos do chrome.
- A execução automatizada não constitui certificação WCAG.
