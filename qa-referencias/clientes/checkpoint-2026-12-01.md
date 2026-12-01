# Checkpoint — homologação de Gerenciar clientes

**Data:** 01/12/2026
**Branch:** `neritech/master`
**Commit-base:** `609f2191`
**Estado:** **PARCIALMENTE HOMOLOGADO**

## Ambiente confirmado

- Checkout em `neritech/master`, atualizado com a origem e com o suporte Codex Cloud do commit `324f23a7f795831592e05a15dc8da6078f410eb7`.
- PostgreSQL 16.16 local em `127.0.0.1:5434/nerisys`, schema `public`; `SELECT 1` aprovado.
- Flyway validou 30 migrations até a versão 385, sem migrations pendentes.
- Backend Spring Boot DEV na porta 8080 e Angular na porta 4200 responderam aos health checks.
- Playwright usou login real e duas empresas QA fictícias. Nenhuma conexão Supabase, HML/PRD ou serviço externo foi usada.

## Evidências da rodada

- Playwright na retomada: 12/12 testes passaram (1 setup de login real + 11 cenários de produto), zero falhos/ignorados/instáveis. A regressão completa `tests/04-clientes` cobriu CRUD PF/PJ, CPF inválido, busca/filtro/status, confirmação/cancelamento, categorias, colunas/paginação, CSV modelo, API sem autenticação, isolamento entre empresas, OS/histórico, PDF/documento, CRUD de veículo e a nova edição de dados/contatos/endereços pela tela.
- Angular unitário: 21/21 testes em `routes/cliente/**/*.spec.ts`.
- Java/PostgreSQL Testcontainers: 44/44 testes selecionados, sem falhas/erros/ignorados; PostgreSQL 16 efêmero separado do banco QA.
- Build Angular DEV final passou em 94 s, com avisos de depreciação Sass preexistentes; Maven compilou o backend durante a execução Java integrada.
- Inventário atualizado: 92 de 218 controles exercitados (42,2%); 0 parciais; 126 sem evidência suficiente. A evidência anterior de CEP somente por API foi substituída por validação da tela com persistência. Ver a matriz datada de 01/12.
- Cleanup de entidades sintéticas está em `finally` nos testes de escrita aprovados; na preparação, a busca autenticada por prefixos de vazamentos anteriores retornou zero.
- Verificação após a regressão no PostgreSQL DEV: zero clientes com nome QA, zero contatos sintéticos, zero endereços remanescentes, zero veículos `QA%` e zero OS `QA-%`.

## Alterações desta entrega

- Foi adicionado um cenário autenticado de edição de dados pessoais/complementares e estados legais, com leitura após PUT, CRUD visual de contato e endereço, validação de CEP, máscara, autopreenchimento, persistência e cleanup em `finally`.
- A screenshot do cenário foi preservada em `qa-referencias/clientes/evidencias/cliente-enderecos-e-contatos-crud.png`.
- As specs criam dados fictícios próprios e limpam cliente/veículo/categoria/OS em `finally`, sem depender de um cliente fixo preexistente.
- Ajustado seletor do status para o rótulo acessível visível, autocomplete de veículo para o nome com sufixo e confirmação de limpar filtros para respeitar que a ação remove busca e filtros avançados.
- Cobertura ampliada para oito larguras de viewport e para rejeição de consulta/cadastro sem sessão.
- Nenhuma alteração de componente/endpoint/migration de produção foi necessária após os cenários executados.

## Pendências antes de homologação integral

1. Completar os 126 controles restantes e os limites/combinações ainda não testados dos 92 exercitados.
2. Provisionar perfis de QA sem admin para permissões somente leitura, parciais e usuário inativo.
3. Validar por teclado e acessibilidade os drawers de endereço/contato já exercitados; testar interface de documentos, WCAG 2.2 AA e zoom/reflow.
4. Testar importação CSV, impressão/etiquetas, ordenação/reordenação de colunas e fluxos de CRM, atendimento, orçamento, vendas, financeiro e fiscal que consomem cliente.
5. Exercitar falhas de rede/sessão, upload malicioso, concorrência, carga e performance com métricas.

**Critério de retomada:** iniciar pela revisão do arquivo `matriz-homologacao-2026-12-01.md` e atualizar o CSV somente com evidência reproduzível. Não promover para “HOMOLOGADO” enquanto os critérios pendentes forem aplicáveis.
