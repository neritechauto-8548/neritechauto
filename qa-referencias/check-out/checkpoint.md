# Check-out — auditoria final

## Referência e ambiente

- Referência única: `01 - check-out.png`, 529×252, SHA-256 em `inventario.csv`; aberta e comparada com captura do navegador.
- PostgreSQL local: `localhost:5434/nerisys`, schema `public`, PostgreSQL 15.4, role `postgres`. Backend executado com perfil Spring `prod`; log confirmou URL JDBC acima.
- Flyway validou 348 migrations e versão V368; schema atualizado, sem migration pendente.
- Sessão Playwright autenticada: `GET /api/usuarios/me` respondeu 200; usuário de teste vinculado à empresa 12 (NERITECH AUTO). Credenciais não foram gravadas em artefatos.

## Implementação e correções

- Check-out abre em overlay global do CDK sobre a OS finalizada. O foco inicial vai ao botão X; Escape, backdrop e X fecham e restauram o foco.
- A ação financeira encaminha ao fluxo de recebimento existente.
- A ação fiscal persiste uma nota interna tenant-scoped e gera PDF Jasper local. Emissão repetida para a mesma OS é idempotente; não houve transmissão à SEFAZ.
- A inspeção visual do primeiro PDF encontrou total zerado apesar de item de R$ 100. `NotaFiscalService` agora calcula os totais pelos valores finais persistidos dos itens. PDF reemitido e renderizado mostra item, serviços e total da nota em R$ 100,00.
- A listagem de funcionários no detalhe da OS foi ajustada de page size 1000 para 100, limite aceito pela API. A URL da foto de perfil protegida não podia ser carregada pelo `<img>` sem cabeçalho; o avatar agora carrega pelo serviço autenticado. Playwright confirmou a requisição de foto HTTP 200 com `X-Tenant-Id: 12`.

## Dados e validações

- Dados sintéticos identificados por `TESTE_MVP_`, empresa 12: OS id 21 / OS-14217; serviço de R$ 100; pagamento id 20; título a receber id 22, pago; recebimento id 5; nota interna id 1, EMITIDA.
- SQL confirmou uma nota fiscal para a OS (contagem 1 após reemissão), um pagamento CONFIRMADO de R$ 100, título PAGO com saldo pendente zero e recebimento de R$ 100.
- Playwright autenticado: botão Check-out habilitado; texto do diálogo conferido; Escape, backdrop e X passaram; POST de emissão e GET de PDF responderam 200; corpo inicia com `%PDF-`; GET da foto de funcionário 200; nenhum erro JavaScript.
- Reabertura do PDF Jasper foi confirmada por renderização Poppler; recorte sem dados pessoais está em `evidencias/03-nota-fiscal-total.png`.
- CREATE e READ foram executados pelo frontend e conferidos no PostgreSQL. UPDATE e DELETE não são ações do diálogo Check-out. Cancelar recebimento é estorno financeiro fora deste fluxo; a nota interna não expõe ação de cancelamento. Os registros sintéticos foram preservados para auditoria e não houve exclusão física.

## Evidências visuais e build

- `evidencias/01-checkout-modal.png`: navegador, mesma dimensão da referência.
- `evidencias/04-comparacao-visual.png`: referência e captura lado a lado. MAE RGB 10,06/255; canais com diferença >24: 10,35%, concentrados principalmente no backdrop e antialiasing. Inspeção visual não encontrou divergência relevante de hierarquia ou composição.
- `evidencias/02-checkout-financeiro-safe.png`: recorte do fluxo financeiro com massa sintética.
- `evidencias/03-nota-fiscal-total.png`: linha sintética e total do PDF Jasper renderizado.
- `yarn build`: aprovado; houve avisos de orçamento SCSS em telas de cliente e perfil, fora dos arquivos desta entrega.
- `mvn -DskipTests compile`: aprovado. Não existe teste Java específico de NotaFiscalService; a integração coberta foi executada contra PostgreSQL real pela interface autenticada.
- Nenhum commit foi criado.

## Status da matriz

Os cinco requisitos CO-001 a CO-005 estão aprovados, com teste e evidência indicados em `matriz-requisitos.csv`.
