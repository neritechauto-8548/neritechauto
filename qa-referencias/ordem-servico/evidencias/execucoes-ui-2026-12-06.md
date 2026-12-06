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
