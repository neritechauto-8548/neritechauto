# Relatório de validação — Gerenciamento de Clientes

**Data:** 30/11/2026
**Conclusão:** **A tela não está homologada.**

## Alteração implementada

A listagem carregava contatos e veículos de cada cliente mesmo quando essas colunas não estavam visíveis, e convertia erros desses pedidos em coleções vazias. Isso consumia chamadas desnecessárias e fazia erro de rede parecer “sem contato/veículo”.

A tela agora evita essas consultas no desktop quando as colunas estão ocultas, mantém os dados para os cartões de layout compacto e diferencia falha operacional de resultado vazio. Uma falha complementar aparece na linha e gera uma única notificação global por página.

Arquivos alterados nesta correção:

- FrontEnd/src/app/routes/cliente/cliente/cliente.ts
- FrontEnd/src/app/routes/cliente/cliente/cliente.html

## Validações executadas

| Verificação | Resultado |
|---|---|
| Build Angular DEV (npx ng build --configuration=development) | Passou; warnings de depreciação Sass e atualização do baseline-browser-mapping |
| Suíte unitária Angular (npm run test:ci) | 292 passaram, 11 falharam, de 303. Os quatro testes de listagem passaram (4/4); o teste de Indicadores de Clientes também passou após corrigir o período não inicializado no teste |
| Compilação Java sem testes (mvn -DskipTests compile) | Passou |
| CORS preflight DEV para 127.0.0.1:4201 | OPTIONS respondeu HTTP 200 |
| Playwright — tema escuro em Gerenciamento de Clientes | Bloqueado no setup: POST /api/auth/login respondeu HTTP 403, antes das asserções da tela |
| Testes Maven | Não iniciados: download de Surefire falhou com erro TLS de certificado; não foi desabilitada validação TLS |
| Integração PostgreSQL | Não executada: nenhum banco isolado test/*_test disponível e Docker indisponível |
| Testes manuais de navegador | Não concluídos |

Falhas unitárias restantes: AUTH-001/login, BaseUrlInterceptor, ordem da navegação lateral, duas verificações de PermissaoService ADM-006, rotas ADM-006, rotas de agendamento, rotas de PDV, rotas de recepção e dois testes de StartupService sem provider de tradução.

## Pendências para homologar

- Investigar o 403 do login no DEV e repetir o setup Playwright.
- Provisionar um banco de testes isolado e executar a suíte de integração sem tocar no banco de desenvolvimento.
- Executar fluxos PF/PJ com criação, edição, pesquisa, contato, endereço, documento e veículo; validar exclusão e limpeza dos dados sintéticos.
- Validar filtros, colunas, categorias, relatórios, indicadores, permissões e isolamento multiempresa.
- Concluir checagem de tema escuro, resoluções 320/768/1440 e acessibilidade.
- Medir o desempenho da listagem e avaliar resumo em lote para os dados complementares quando as colunas forem utilizadas.
- Rever os testes de escrita existentes para garantir limpeza dos registros sintéticos mesmo em caso de falha.
- Manter o commit desta entrega limitado aos arquivos de clientes e QA; as alterações preexistentes de outros módulos ficam fora.

## Segurança e integridade

Nenhuma migração foi aplicada e nenhum registro do banco foi criado, alterado ou removido nesta rodada. A configuração protegida do banco DEV foi preservada. Não foram incluídos segredos ou credenciais nos artefatos de QA.
