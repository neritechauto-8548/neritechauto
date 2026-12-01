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

- Playwright na retomada: 13/13 testes passaram (1 setup de login real + 12 cenários de produto), zero falhos/ignorados/instáveis. A regressão completa `tests/04-clientes` cobriu CRUD PF/PJ, CPF inválido, busca/filtro/status, confirmação/cancelamento, categorias, colunas/paginação, CSV modelo, API sem autenticação, isolamento entre empresas, OS/histórico, PDF/documento, CRUD de veículo, edição de dados/contatos/endereços e anexos pela tela.
- Angular unitário: 21/21 testes em `routes/cliente/**/*.spec.ts`.
- Java/PostgreSQL Testcontainers: 44/44 testes selecionados, sem falhas/erros/ignorados; PostgreSQL 16 efêmero separado do banco QA.
- Build Angular DEV final passou em 94 s, com avisos de depreciação Sass preexistentes; Maven compilou o backend durante a execução Java integrada.
- Inventário atualizado: 100 de 220 controles exercitados (45,5%); 0 parciais; 120 sem evidência suficiente. Foram adicionados dois controles de upload ausentes; anexos, copiar endereço e composição da consulta de mapa foram validados. Ver a matriz datada de 01/12.
- Cleanup de entidades sintéticas está em `finally` nos testes de escrita aprovados; na preparação, a busca autenticada por prefixos de vazamentos anteriores retornou zero.
- Verificação após a regressão no PostgreSQL DEV: zero clientes com nome QA, zero contatos sintéticos, zero endereços, zero documentos `contrato-cliente-qa.pdf`, zero veículos `QA%` e zero OS `QA-%`.

## Alterações desta entrega

- Foi adicionado um cenário autenticado de edição de dados pessoais/complementares e estados legais, com leitura após PUT, CRUD visual de contato e endereço, validação de CEP, máscara, autopreenchimento, persistência e cleanup em `finally`.
- A screenshot do cenário foi preservada em `qa-referencias/clientes/evidencias/cliente-enderecos-e-contatos-crud.png`.
- A nova jornada de anexos rejeita MIME e assinatura PDF inválidos, persiste arquivo válido, confirma nome/bytes no download e exclui o documento. Screenshot preservada em `qa-referencias/clientes/evidencias/cliente-anexos-ui.png`.
- A jornada de endereço verifica o conteúdo da área de transferência e os parâmetros da URL do mapa sem abrir serviços externos; a saída foi atualizada na screenshot representativa.
- Uma execução focada de edição de contato observou uma resposta incoerente isolada (nome concatenado e telefone antigo). Foram adicionadas asserções do valor dos campos e do corpo do PUT; duas execuções focadas subsequentes e a regressão completa 13/13 passaram. A causa não foi reproduzida, então o caso permanece sob observação.
- As specs criam dados fictícios próprios e limpam cliente/veículo/categoria/OS em `finally`, sem depender de um cliente fixo preexistente.
- Ajustado seletor do status para o rótulo acessível visível, autocomplete de veículo para o nome com sufixo e confirmação de limpar filtros para respeitar que a ação remove busca e filtros avançados.
- Cobertura ampliada para oito larguras de viewport e para rejeição de consulta/cadastro sem sessão.
- Nenhuma alteração de componente/endpoint/migration de produção foi necessária após os cenários executados.

## Pendências antes de homologação integral

1. Completar os 120 controles restantes e os limites/combinações ainda não testados dos 100 exercitados.
2. Provisionar perfis de QA sem admin para permissões somente leitura, parciais e usuário inativo.
3. Validar por teclado e acessibilidade os drawers de endereço/contato/documentos já exercitados; testar falhas e permissões da área de transferência; executar WCAG 2.2 AA e zoom/reflow.
4. Testar importação CSV, impressão/etiquetas, ordenação/reordenação de colunas e fluxos de CRM, atendimento, orçamento, vendas, financeiro e fiscal que consomem cliente.
5. Exercitar falhas de rede/sessão, upload malicioso, concorrência, carga e performance com métricas.

**Critério de retomada:** iniciar pela revisão do arquivo `matriz-homologacao-2026-12-01.md` e atualizar o CSV somente com evidência reproduzível. Não promover para “HOMOLOGADO” enquanto os critérios pendentes forem aplicáveis.
