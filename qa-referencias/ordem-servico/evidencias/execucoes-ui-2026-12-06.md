# Evidências da homologação da UI de OS — 2026-12-06

## Ambiente
- DEV Codex Cloud; tenant QA autenticado; API Spring Boot, Angular e PostgreSQL interno.
- PostgreSQL 16.16, nerisys.public, 31 migrations Flyway até V386.
- Não foram acionados envios a destinatários externos ou dados reais.

## Execuções aprovadas
- Spec existente tests/03-oficina/ordens-servico/ordens-servico.spec.ts: 4/4 aprovados (setup de autenticação + layout/formulário, CRUD, importação/calendário/indicadores), sem falhas, skips ou instáveis, 44,8 s.
- Teste direcionado filtra, ordena, pagina e personaliza colunas da listagem de OS: 2/2 aprovados (setup + OS-01), sem falhas, skips ou instáveis, 13,8 s. Criou 16 OS sintéticas, filtrou por texto/situação/status, ordenou, navegou páginas 1/2, ocultou/restaurou coluna e removeu fixtures pela API no finally.
- Teste backend de idempotência dos nove status padrão: 1/1 aprovado; Surefire 33,6 s.
- Classe backend OrdemServicoTenantIntegrationTest: 12/13 aprovados, 0 erros/skip, 51,4 s. Única falha: comprovantesERelatorioPdfDaVendaDiretaRespeitamTenantPermissaoEConteudoPersistido espera 15.00, enquanto o PDF de venda direta usa R$ 15,00. Fora do escopo de OS; sem correção neste lote.
- Build direcionado do backend: mvn -DskipTests package, BUILD SUCCESS em 4,5 s.

## Tentativas e correções do cenário OS-01
1. O seletor usava o texto do link, mas o link expõe o nome acessível Abrir ordem de serviço ...; corrigido para o nome acessível.
2. Menu de colunas é multi-seleção e permanece aberto após cada checkbox; o teste alterna a mesma caixa e fecha com Escape.
3. Filtros Angular usam ngValue; o teste escolhe a opção visível Aberta.
4. Cenário final passou em 7,2 s; autenticação em 4,4 s.

Duas tentativas excederam 120 s enquanto o teste executava ações; o finally não concluiu DELETE depois do prazo. Em cada caso, as 16 linhas foram identificadas por tenant, IDs e prefixo exclusivos; tabelas filhas/FKs foram consultadas e não havia vínculos. Uma transação removeu somente aquelas fixtures. PostgreSQL confirmou zero OS sintéticas restantes. A execução final removeu via API.

## Continuidade OS-03 — 2026-12-06

- Inicializações DEV usadas para este lote: 86 s, 88 s e 85 s (incluem verificações e health); cada uma confirmou PostgreSQL 16.16, `SELECT 1`, 31 migrations até V386, backend e Angular. A tentativa executada após uma sessão anterior não encontrou o backend e encerrou no health antes de iniciar Playwright; não contou como teste.
- O cenário Playwright `associa o veículo do cliente selecionado à ordem de serviço e recupera o vínculo` passou em 2/2 (setup de login real + cenário), 0 falhas/skip/flaky, 17,1 s total; cenário 9,4 s. Criou cliente e veículo sintéticos, consultou a lista autenticada de veículos daquele cliente, selecionou cliente e veículo no drawer, abriu a OS (201) e confirmou os mesmos `clienteId` e `veiculoId` após GET autenticado.
- Primeira execução de ajuste da fixture: API recusou placa sintética não compatível com o padrão brasileiro validado; a placa do teste foi corrigida para formato Mercosul válido. Segunda execução: a lista da API veio no envelope padrão `{ data: [...] }`, não como array no topo; o teste passou a ler o contrato correto. Terceira execução passou. Nenhuma dessas falhas indicou defeito do produto.
- Teste backend direcionado `jwtDaEmpresaAIsolaLeituraEdicaoExclusaoEReferencias`: 1/1, 0 falhas/erros/skip, BUILD SUCCESS; execução Maven 45,6 s. Com PostgreSQL 16 efêmero Testcontainers, confirmou 404 para veículo de outra empresa e para veículo da mesma empresa associado a outro cliente; confirmou ausência de OS inválida persistida.
- Consulta ao PostgreSQL DEV depois do cenário Playwright: `clientes_sinteticos=0`, `veiculos_sinteticos=0`, `os_sinteticas=0`.
- O componente OS não contém campo/ação de consentimento LGPD. A obrigação e as condições de consentimento não foram inferidas: referências 01.3/01.6/01.7 ausentes impedem verificar se esse controle deveria existir e comparar sua apresentação. A cobertura funcional de vínculo e isolamento passou, mas OS-03 segue BLOQUEADO até existir regra/evidência verificável de consentimento e as referências necessárias.

## Artefatos
- FrontEnd/test-results/results.json e results.xml (ignorados pelo Git; correspondem à última execução direcionada 2/2).
- Screenshots em FrontEnd/test-results/03-oficina-ordens-servico-*, incluindo lista filtrada/ordenada, responsividade e PDF gerado pelo CRUD.
- Estado de sessão e credenciais permanecem fora do Git.

## Continuidade OS-04 — 2026-12-06

- Playwright direcionado `adiciona serviço e peça com descontos e persiste os totais da OS`: 2/2 aprovados (setup de autenticação real + cenário), 0 falhas/skip/flaky, 28,8 s total; cenário 20,9 s. DEV iniciou com PostgreSQL 16.16, `SELECT 1`, 31 migrations até V386, backend e Angular saudáveis.
- Fixture fictícia abriu uma OS pela UI, selecionou serviço do catálogo e produto do estoque, adicionou quantidade 2 com preço unitário de R$ 100/50 e descontos percentual (10%) e fixo (R$ 25). API devolveu 201; os valores persistidos foram subtotal/desconto/final: serviço 200/20/180; produto 100/25/75; total da OS 255. GET autenticado confirmou os vínculos e totais; recarga da rota manteve os dois itens e total 255.
- Remoção unitária do serviço pela ação da linha, diálogo de confirmação e DELETE autenticado concluiu com 204; a tabela atualizou, o produto permaneceu e totalizou R$ 75 pela UI e GET. `finally` removeu produto, OS e cliente. Consulta PostgreSQL DEV posterior: zero clientes, OS e itens com marcador sintético; Flyway permaneceu em 31/V386. Captura ignorada pelo Git: `FrontEnd/test-results/03-oficina-ordens-servico--a4068--e-persiste-os-totais-da-OS-dev-admin-chromium/os04-itens-persistidos.png`.
- Correções durante o cenário: a seleção do tipo OS não estava confirmada antes de salvar; a captura mostrou o campo obrigatório vazio e não houve POST. Foi incluída espera verificável para a opção selecionada e limite de 20 s no POST. Corrigido também o argumento `info` do screenshot. A ação da linha usava um modelo de menu recriado no mesmo clique; passou a manter ações estáveis apontadas ao item selecionado. O teste traz a linha para o centro antes do clique do menu, evitando que a área de overlay fique abaixo da janela.
- Houve uma execução sem ambiente disponível no navegador após o health inicial reportar serviços reutilizados. A execução final usou o startup gerenciado com `--start` na mesma sessão e passou; nenhuma fixture dessa tentativa foi criada. Duas tentativas anteriores com fixtures foram limpas via API DEV; a conferência PostgreSQL final está zerada.
- OS-04 permanece `PENDENTE`: edição de item, validação de desconto inválido, remoção múltipla, compras/cotações e comparação visual ainda não foram homologadas. A cesta de produtos continua desabilitada com a mensagem de mapeamento de cotação ausente; as imagens 01.8, 01.13, 01.17 e 01.20–01.26 não existem no checkout. Não inferir regra nem declarar aprovação integral.

### OS-04 follow-up — validação de limites — 2026-12-06

- Playwright direcionado passou 2/2 (autenticação real + cenário), 26,7 s total; cenário 19,3 s. A fixture criou uma OS por API autenticada em DEV e validou a tela de itens, evitando repetir a abertura de cabeçalho já coberta por OS-02.
- Com subtotal de R$ 100, percentual 101% e valor fixo R$ 101 exibiram mensagens acessíveis e desabilitaram “Adicionar à OS”; valor fixo R$ 100 habilitou a ação. O diálogo foi cancelado sem gravação. GET autenticado manteve uma peça, um serviço e total R$ 255. PostgreSQL confirmou zero clientes/OS/itens sintéticos após limpeza; Flyway 31/V386.
- Correção: `p-inputnumber` descartava a entrada acima do teto sem explicação. Removido o limite visual que escondia o valor; o validador da tela agora exibe mensagens distintas para percentual e valor fixo e bloqueia submissão. O cenário tira o foco do campo para o controle propagar o valor editado.
- Exclusão unitária com confirmação continua comprovada pela execução anterior aprovada (2/2, cenário 20,9 s). O follow-up de edição via menu na navegação direta não manteve o item de ação/diálogo estável; as tentativas foram encerradas sem declarar aprovação. Edição e remoção múltipla permanecem pendentes.
- OS-04 continua PENDENTE para edição, remoção múltipla, compras/cotações e comparação visual. A cesta de cotação está desabilitada com aviso de mapeamento ausente.
