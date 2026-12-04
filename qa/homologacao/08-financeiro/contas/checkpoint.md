# Homologação — Contas

## Retomada

- Tela: **Contas**, SaaS Angular `ContasComponent`.
- Rota: `/financeiro/contas`.
- Branch: `neritech/master`.
- Base desta trilha: `8f1323c0` (`docs(qa): iniciar homologacao de Contas`), sobre `283a2cb4`.
- Ambiente: Codex Cloud DEV; HML/PRD não acessados.
- Skill: `$neritech-auto` v1.3.1. As 42 seções foram usadas como catálogo e registradas em `aplicabilidade-42-secoes.csv`.
- Repositório tinha alterações alheias em Backoffice, PortalCliente, Landing Page e artefatos de Compras. Foram preservadas e excluídas desta entrega.

## Aplicabilidade e escopo

- Escopo direto: listagem de pagar/receber, filtros apresentados, resumo, criação, edição, quitação, exclusão, autorização/isolamento e APIs/persistência usados pela rota.
- Fora do escopo: telas financeiras adjacentes e configurações independentes, exceto dependências chamadas diretamente por Contas.
- Catálogo: 39 seções aplicáveis; seções 10 (documentos mascarados), 34 (integrações externas não oferecidas) e 35 (impressão/exportação não oferecida) não aplicáveis, cada uma justificada na matriz de aplicabilidade.
- Matriz funcional atual: 16 controles, 15 `APROVADO`, 1 `BLOQUEADO`, 0 `PENDENTE`, 0 `REPROVADO`. O status bloqueado impede homologação integral.

## Ambiente DEV confirmado em 04/12/2026

- PostgreSQL 16.16 em `127.0.0.1:5434/nerisys`: autenticado, `SELECT 1` aprovado.
- Flyway: 30 migrations concluídas até V385, sem pendências.
- Backend em `127.0.0.1:8080/api`: readiness HTTP 200.
- Angular em `127.0.0.1:4200`: rota de login HTTP 200.
- `bash scripts/dev/health.sh --codex-cloud --saas-only`: aprovado em aproximadamente 1 s.
- Serviços existentes foram reutilizados. A suíte autenticada usou credenciais sintéticas DEV sem exibi-las ou versioná-las.

## Implementação concluída

- A tela busca todas as páginas de pagar e receber, aplica datas inclusivas e mantém chave composta por tipo/ID para a tabela.
- Criação/edição de pagar e receber usam a empresa da sessão, formulário com validação de valores/datas e feedback global. Os rótulos dos filtros e seletores foram ligados aos controles para uso acessível.
- Quitação de contas a pagar usa endpoint transacional próprio, atualiza saldo/status/data e sincroniza saída no fluxo de caixa. Resultado total/parcial/falha é informado e a lista recarrega.
- Controllers rejeitam `empresaId` divergente da sessão; operações de título são limitadas à empresa autenticada.
- Backend valida valores positivos e protege exclusão de contas com pagamentos ou recebimentos registrados, incluindo recebimentos parciais.
- Repositório de contas a pagar oferece consultas distintas para sem data, somente início, somente fim e intervalo, evitando parâmetro nulo ambíguo no PostgreSQL.
- Opção enganosa de transferências foi removida desta listagem. Edição e exclusão usam diálogos e toast global.
- Mensagem de bloqueio de edição em título a receber com recebimento parcial foi corrigida para descrever alteração, não exclusão.

## Validação final

- Playwright final: **13/13 aprovados**, 12 casos da tela mais setup de autenticação real, duração reportada 1,4 min.
- Reteste focado de pagar/receber nesta retomada: **3/3 aprovados**, incluindo setup real, os dois casos CRUD existentes concluídos em 29,2 s. Inicialização/health SaaS após processos ausentes: 78 s; PostgreSQL/Flyway reutilizados, 30 migrations até V385 e sem pendências.
- Após a execução, as sessões do administrador sintético de QA foram revogadas pela API DEV (HTTP 204) como medida de proteção; senha e permissões permaneceram intactas.
- Backend direcionado: **7/7 aprovados** em `ContasPagarServiceTest` e `ContasReceberServiceTest`, Maven 6,98 s.
- `permissionGuard.spec.ts`: **5/5 aprovados**, Chrome Headless, duração total 17,93 s.
- Build Angular DEV: concluído em 54,53 s. Avisos de Baseline desatualizado e `@import` Sass depreciado em relatórios não relacionados; sem erro de build.
- Evidência detalhada: [`evidencias/contas-dev.md`](evidencias/contas-dev.md).
- Após o reteste, consulta PostgreSQL confirmou zero títulos sintéticos residuais de pagar e receber. O registro criado pela tentativa com URL de teste divergente foi removido pela API autenticada. Não foram criados dados de apoio para filtros de classificação.

## Controle bloqueado e próximo passo

- `CT-16 — Filtros por classificação` está `BLOQUEADO`. As tabelas DEV de conta bancária, departamento, plano de contas e forma de pagamento estão vazias em todas as empresas. O endpoint de departamento inativa o registro em vez de excluí-lo; criar massa só para esse teste deixaria dados auxiliares residuais. A implementação dos filtros existe, mas não há opções reais para provar seleção e vínculo.
- Os controles de criação, edição e exclusão de pagar/receber (CT-05, CT-06 e CT-07) foram retestados nesta retomada sem alterações de código; permanecem aprovados. Duas tentativas anteriores falharam apenas no processo/URL do executor e não são contadas como evidência positiva; detalhes e correção estão no relatório de evidências.
- Para retomar: disponibilizar referências financeiras sintéticas de QA com limpeza reversível; executar apenas o teste direcionado de CT-16, verificar o vínculo persistido e atualizar matriz/checkpoint. Os outros 15 controles aprovados não precisam ser repetidos sem mudança que os afete.

## Parecer e Git

**PARCIALMENTE HOMOLOGADO em DEV.** 15 de 16 controles funcionais aprovados; CT-16 bloqueado por ausência de dados auxiliares. Não declarar homologação integral até essa evidência.

- Commit de implementação/evidências: `bd352eca` (`feat(financeiro): homologar tela Contas em DEV`).
- Publicação de `neritech/master`: commits desta retomada publicados em `origin/neritech/master` por push não forçado.
- Credenciais, sessões, `.dev` e artefatos de teste não devem ser versionados.
