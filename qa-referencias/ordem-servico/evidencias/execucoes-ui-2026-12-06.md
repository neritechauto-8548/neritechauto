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

## Artefatos
- FrontEnd/test-results/results.json e results.xml (ignorados pelo Git; correspondem à última execução direcionada 2/2).
- Screenshots em FrontEnd/test-results/03-oficina-ordens-servico-*, incluindo lista filtrada/ordenada, responsividade e PDF gerado pelo CRUD.
- Estado de sessão e credenciais permanecem fora do Git.
