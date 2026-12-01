# Checkpoint — homologação de Gerenciar clientes

**Data:** 01/12/2026
**Branch:** `neritech/master`
**Commit-base:** `5578614b`
**Estado:** **PARCIALMENTE HOMOLOGADO**

## Ambiente confirmado

- Checkout em `neritech/master`, atualizado com a origem e com o suporte Codex Cloud do commit `324f23a7f795831592e05a15dc8da6078f410eb7`.
- PostgreSQL 16.16 local em `127.0.0.1:5434/nerisys`, schema `public`; `SELECT 1` aprovado.
- Flyway validou 30 migrations até a versão 385, sem migrations pendentes.
- Backend Spring Boot DEV na porta 8080 e Angular na porta 4200 responderam aos health checks.
- Playwright usou login real e duas empresas QA fictícias. Nenhuma conexão Supabase, HML/PRD ou serviço externo foi usada.

## Evidências da rodada

- Playwright: 11/11 testes passaram (1 setup de login real + 10 cenários da tela), zero falhos/ignorados. Abrange CRUD PF/PJ, CPF inválido, busca/filtro/status, confirmação/cancelamento, categorias, colunas/paginação, CSV modelo, API sem autenticação, isolamento entre empresas, OS/histórico, PDF/documento e CRUD de veículo.
- Angular unitário: 21/21 testes em `routes/cliente/**/*.spec.ts`.
- Java/PostgreSQL Testcontainers: 44/44 testes selecionados, sem falhas/erros/ignorados; PostgreSQL 16 efêmero separado do banco QA.
- Build Angular DEV final passou em 94 s, com avisos de depreciação Sass preexistentes; Maven compilou o backend durante a execução Java integrada.
- Inventário: 34 de 218 controles exercitados (15,6%); 1 parcial; 183 sem evidência suficiente. Ver a matriz datada de 01/12.
- Cleanup de entidades sintéticas está em `finally` nos testes de escrita aprovados; na preparação, a busca autenticada por prefixos de vazamentos anteriores retornou zero.
- Verificação após a suíte final no PostgreSQL DEV: zero clientes sintéticos, zero veículos de QA e zero OS `QA-%` (`0|0|0`).

## Alterações desta entrega

- As specs passaram a criar clientes fictícios próprios e limpar cliente/veículo/categoria/OS em `finally`, sem depender de um cliente fixo preexistente.
- Ajustado seletor do status para o rótulo acessível visível, autocomplete de veículo para o nome com sufixo e confirmação de limpar filtros para respeitar que a ação remove busca e filtros avançados.
- Cobertura ampliada para oito larguras de viewport e para rejeição de consulta/cadastro sem sessão.
- Nenhuma alteração de componente/endpoint/migration de produção foi necessária após os cenários executados.

## Pendências antes de homologação integral

1. Completar os 183 controles restantes e os limites/combinações ainda não testados dos 34 exercitados.
2. Provisionar perfis de QA sem admin para permissões somente leitura, parciais e usuário inativo.
3. Validar visualmente e por teclado os drawers/modais de endereço, contato e documento; executar WCAG 2.2 AA e zoom/reflow.
4. Testar importação CSV, impressão/etiquetas, ordenação/reordenação de colunas e fluxos de CRM, atendimento, orçamento, vendas, financeiro e fiscal que consomem cliente.
5. Exercitar falhas de rede/sessão, upload malicioso, concorrência, carga e performance com métricas.

**Critério de retomada:** iniciar pela revisão do arquivo `matriz-homologacao-2026-12-01.md` e atualizar o CSV somente com evidência reproduzível. Não promover para “HOMOLOGADO” enquanto os critérios pendentes forem aplicáveis.
