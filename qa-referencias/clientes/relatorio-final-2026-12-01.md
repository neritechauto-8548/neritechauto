# Relatório final — Gerenciar clientes

**Data:** 01/12/2026
**Rota principal:** `/cliente/listar`
**Módulo:** Clientes
**Branch:** `neritech/master`
**Base desta rodada:** `5578614b`
**Parecer:** **PARCIALMENTE HOMOLOGADO — NO-GO para considerar a homologação integral concluída.**

## Resultado

Os fluxos exercitados funcionaram com autenticação, backend Spring Boot e PostgreSQL reais. A rodada confirmou CRUD PF/PJ, filtros e paginação, preferências de colunas, criação e remoção de categoria, bloqueio de acesso sem sessão, isolamento entre empresas, preservação do histórico de OS, geração/transferência de PDF e CRUD de veículo. Não houve defeito de produto reproduzido nesses cenários.

O resultado permanece parcial porque o inventário inclui 218 controles: 34 têm cenário executado (15,6%), um controle de CEP foi verificado apenas pelo endpoint, e 183 ainda não têm evidência suficiente. A suíte cobre caminhos representativos, não valida individualmente todos os campos e fluxos solicitados.

## Funcionalidades e correções

- **Implementadas/corrigidas no produto nesta rodada:** 0. A base já contém a regra `V385` de preservação do histórico de OS e a listagem evita consultas complementares quando as colunas Contato/Veículos não estão visíveis; ambas foram mantidas.
- **Melhorias de QA:** isolamento e limpeza de dados sintéticos em testes de escrita; cliente próprio para o teste de veículo; seletor de status e autocomplete alinhados aos rótulos visíveis; verificação de filtros sem pressupor total fixo; cobertura de viewport e de API anônima ampliada.
- **Migrations/APIs/componentes de produção alterados:** nenhum.
- **Controles exercitados:** 34/218. **Parcial:** 1. **Sem evidência suficiente:** 183.

## Testes e banco

| Camada | Resultado |
|---|---|
| Playwright integrado | 11/11 passaram, incluindo setup com login real e 10 cenários da tela |
| Angular unitário do domínio de clientes | 21/21 passaram |
| Java unitário/integração PostgreSQL isolado | 44/44 passaram |
| Total das três rodadas | 76 aprovados, 0 falhos, 0 ignorados |
| PostgreSQL Codex Cloud DEV | PostgreSQL 16.16, `127.0.0.1:5434/nerisys`, `public`, `SELECT 1` aprovado |
| Build Angular DEV | Passou em 94 s; avisos preexistentes de `@import` Sass |
| Flyway | 30 migrations validadas, versão 385, sem pendências |

Os artefatos HTML/JSON/JUnit, screenshots e traces ficam em `FrontEnd/playwright-report/` e `FrontEnd/test-results/` no workspace e são ignorados pelo Git. Sessões, credenciais e tokens não foram versionados.

## Segurança, privacidade e qualidade

- A API negou consulta e criação sem autenticação (401/403).
- A empresa QA B não leu o cliente da empresa A; a consulta por ID resultou em 404, a busca ficou vazia e o tenant adulterado não concedeu acesso.
- A exclusão de cliente referenciado por OS foi bloqueada com 409; a OS e endereço permaneceram após inativação.
- Upload/download do PDF validou o conteúdo byte a byte e `X-Content-Type-Options: nosniff`.
- Consulta final no PostgreSQL confirmou zero clientes, veículos e ordens de serviço com os prefixos sintéticos da rodada (`0|0|0`).
- A viewport do formulário foi exercitada em 320, 375, 390, 768, 1024, 1280, 1440 e 1920 px. A checagem cobriu contenção do botão, não toda a interface em todas as dimensões.
- Acessibilidade completa, permissões de perfis não administradores, auditoria/LGPD e performance ainda não foram homologadas.
- Serviços externos, envio de mensagens, pagamento e emissão fiscal não foram invocados.

## Pendências e decisão

Faltam validações individuais de campos, permissões por perfil, fluxos visuais de endereço/contato/documento, importação CSV, etiquetas/impressão, ordenação/reordenação, WCAG 2.2 AA, tolerância a falhas, concorrência/performance e integrações completas com CRM, atendimento, orçamento, vendas, financeiro e fiscal.

**Classificação:** PARCIALMENTE HOMOLOGADO.
**Parecer:** **NO-GO** para afirmar que todos os critérios de homologação integral foram atendidos. O avanço para HML deve ocorrer após fechar a matriz e validar os perfis/fluxos pendentes; HML e integrações externas não foram acessados nesta rodada.

## Arquivos modificados nesta rodada

- `FrontEnd/tests/04-clientes/gerenciar-clientes/crud.spec.ts`
- `FrontEnd/tests/04-clientes/veiculos-historico/veiculos.spec.ts`
- `qa-referencias/clientes/inventario-controles-retomada.csv`
- `qa-referencias/clientes/matriz-homologacao-2026-12-01.md`
- `qa-referencias/clientes/checkpoint-2026-12-01.md`
- `qa-referencias/clientes/relatorio-final-2026-12-01.md`
