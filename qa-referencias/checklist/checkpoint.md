# Checkpoint — Checklist de veículos

Atualizado em 2026-12-06 UTC. Branch `neritech/master`.

Rota: `/configuracoes/checklist`.
Base observada antes da homologação: `b8de5e95` (`feat(home): validate dashboard catalog and flows`). O checkout contém outras alterações não relacionadas; elas não foram incorporadas a este checkpoint nem devem ser incluídas no commit do Checklist.

## Método e aplicabilidade

Executadas as cinco etapas: **Analisar → Implementar e corrigir → Testar e retestar → Validar → Homologar**. O catálogo técnico de 42 seções não foi convertido em 42 rodadas. O ledger `evidencias/aplicabilidade-42-secoes.csv` registra 39 seções aplicáveis e três não aplicáveis, com justificativas.

Critérios rastreados individualmente em `matriz-requisitos.csv`: **16 APROVADOS, 2 PENDENTES, 4 BLOQUEADOS** (22 controles). A homologação é parcial; não há base para declarar 100%.

## Implementações e correções concluídas

- Consolidada a lista de 14 categorias e a compatibilidade exata, por família, `OUTRO` e veículos legados sem categoria.
- Filtro de inspeções enviado à API pelo tipo real do veículo; DTOs incluem tipo do veículo e o backend filtra pelo campo correspondente.
- Corrigido `UPDATE ... FROM` PostgreSQL que referenciava `versao` sem qualificar alias (`it.versao`), causando coluna ambígua ao atualizar item.
- Formulários e erros da tela ganharam limites/validações observáveis; estado concluído é rotulado corretamente e mensagens evitam revelar detalhes internos.
- Contador de evidências usa singular/plural; itens de inspeção finalizada não aceitam alteração.
- E2E direcionado cobre CRUD, ciclo com/sem OS, compartilhamento público com minimização, filtro/busca, PDF, viewport estreito, item extra e upload/recuperação de evidência.

## Evidência final

`evidencias/playwright-dev-2026-12-06.md` contém comandos, contagens, duração e agregados PostgreSQL. Regressão focada final: **6/6 aprovada** contando setup de login real; cinco casos de produto. PostgreSQL DEV 16.16, `SELECT 1`, 31 migrations aplicadas, versão 386, nenhuma pendente. O vínculo da OS e os dados `123456`/`1/2` foram confirmados por consulta agregada. O arquivo de teste baixou os mesmos bytes PNG enviados. A fixture sintética permanece no DEV para preservar histórico, vínculo e idempotência dos testes.

## Pendências reais

- `CHK-06` BLOQUEADO: prova positiva do filtro por categoria precisa de veículo QA tipado; os veículos disponíveis estão sem `tipo_veiculo`.
- `CHK-11` PENDENTE: testar rejeição acima de 10 MiB e confirmar a resposta efetiva da configuração DEV.
- `CHK-12` PENDENTE: persistência dos campos opcionais de criação (prioridade não padrão, revisor, prazo e visibilidade).
- `CHK-19` BLOQUEADO: falta uma sessão QA DEV autorizada sem permissão de escrita para prova 403.
- `CHK-20` BLOQUEADO: falta uma segunda empresa/sessão DEV autorizada para tentativa cross-tenant.
- `CHK-22` BLOQUEADO: falta volume representativo e SLO definido para medir performance.

Sem defeito impeditivo reproduzido nos cinco cenários finais. Os bloqueios são limitações verificáveis de fixture, perfil e critério de escala; não foram convertidos em aprovação.

## Estado de retomada

Próximo controle independente: `CHK-11`, depois `CHK-12`; os bloqueios `CHK-06`, `CHK-19`, `CHK-20` e `CHK-22` aguardam recursos QA apropriados. Não reiniciar os testes verdes sem alteração que os afete. PostgreSQL DEV permanece disponível; backend/Angular são encerrados pelo script ao concluir e devem ser inicializados somente por `scripts/dev/test.sh` quando necessários. Os testes não devem acessar HML/PRD nem imprimir credenciais.

## Git

O commit `0f36174b` (`fix(checklist): validate inspection lifecycle in DEV`) contém as alterações de Checklist, a linha do módulo 03 e as evidências desta homologação; foi publicado por fast-forward em `origin/neritech/master`. Este checkpoint atualizado será registrado em um commit documental subsequente. Mudanças de Relatórios/Backoffice/Landing/Portal, artefatos gerados, `.env`, credenciais e arquivos de sessão ficaram fora do commit.
