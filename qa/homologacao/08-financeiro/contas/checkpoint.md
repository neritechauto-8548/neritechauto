# Homologação — Contas

## Identificação e retomada

- Tela: **Contas**, SaaS Angular `ContasComponent`.
- Rota: `/financeiro/contas`.
- Branch: `neritech/master`.
- SHA-base: `283a2cb4` (`docs(qa): registrar publicação do checkpoint VD`).
- Ambiente: Codex Cloud DEV; não foram usados HML ou PRD.
- Checkpoint anterior: não encontrado para esta tela. Este registro inicia a trilha sem alterar checkpoints de outros módulos.
- Skill: `$neritech-auto` v1.3.1; catálogo de 42 seções consultado seletivamente conforme `aplicabilidade-42-secoes.csv`.

## Ambiente verificado em 03/12/2026

- PostgreSQL DEV `127.0.0.1:5434/nerisys`: `SELECT 1` aprovado; Flyway íntegro, 30 migrations concluídas até V385.
- Backend DEV: readiness respondeu `UP` em `127.0.0.1:8084/api/actuator/health/readiness`.
- Angular: `127.0.0.1:4200/auth/login` respondeu HTTP 200.
- O script padrão `health.sh --codex-cloud --saas-only` validou o banco e o Flyway, mas reportou falha porque verifica a API em `:8080`; o serviço disponível e saudável nesta retomada está em `:8084`. A divergência de porta será considerada ao executar os testes, sem reiniciar ou substituir processos saudáveis.
- Duração observada: estado do executor/Git/árvore de arquivos <1 s; checks de banco e health ~5 s.

## Escopo

Inclui carregamento e resumo de contas a pagar/receber na rota, filtros exibidos, criação, edição, quitação em lote, exclusão, permissões, isolamento por empresa e seus endpoints diretamente consumidos. Rotas próprias de contas bancárias, plano de contas, caixa, transferências, contas a pagar detalhada e contas a receber detalhada ficam fora do escopo; suas dependências só serão verificadas quando necessárias a este fluxo.

Não foi encontrada captura visual aprovada desta rota. A evidência `09 - financeiro.png` existente representa importação de histórico, portanto não será usada como referência visual da tela Contas.

## Análise inicial

Foram identificados riscos/defeitos que ainda precisam de reprodução e validação:

- A tela busca no máximo 100 itens de cada tipo e não oferece paginação; totais e filtros podem ficar incompletos.
- O botão de editar não possui ação conectada.
- A opção “Transferencias” filtra texto dentro de contas a pagar/receber, sem carregar movimentos de transferência.
- Exclusão usa confirmação nativa (`confirm()`), fora do diálogo global requerido.
- O filtro por tipo, intervalo de vencimento e seletores auxiliares precisam ser confrontados com dados reais e limites.
- Os endpoints de contas a pagar/receber usam `empresaId` informado em várias operações; é necessário validar a empresa contra a sessão em cada caminho usado pela tela.
- Os campos de valor/data e o ciclo de quitação precisam ser validados com a regra e a persistência do backend.

Esses pontos não são aprovados/reprovados ainda; a matriz registra o próximo controle verificável.

## Matriz e aplicabilidade

- Controles funcionais: 14; todos iniciam `PENDENTE` até obter evidência por execução.
- Catálogo técnico: 40 seções aplicáveis; 2 `NÃO APLICÁVEL`, com justificativa individual.
- Evidências e resultados serão registrados em `evidencias/` e nas linhas da matriz. Arquivos de sessão/credenciais permanecem fora do Git.

## Próximo passo

1. Confirmar proxy/API e ler permissões, contratos e regras já implementadas.
2. Corrigir a causa raiz das falhas aplicáveis nesta rota e cobrir lacunas com testes direcionados.
3. Executar Playwright autenticado em DEV e conferir gravações/isolamento no PostgreSQL.
4. Atualizar matriz, aplicabilidade e checkpoint; executar regressão focada e registrar o parecer.

## Estado atual

**PARCIALMENTE HOMOLOGADO — análise iniciada; 0/14 controles aprovados.** Não há aprovação técnica até a execução das evidências pendentes. Alterações preexistentes fora do alvo continuam preservadas e não pertencem a esta trilha.
