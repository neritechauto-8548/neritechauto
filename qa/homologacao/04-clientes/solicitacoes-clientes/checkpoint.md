# Checkpoint — Solicitações dos clientes

## Estado

- Rota `/cliente/solicitacoes`; branch `neritech/master`.
- Parecer atual **PARCIAL**: 11/12 controles aprovados; `SC-03` bloqueado por falta de evidência integrada do join com veículo persistido. Os demais controles têm status independente na matriz.
- Relatório final e seis capturas: `evidencias/execucao-final.md` e `evidencias/`.
- Aplicabilidade das 42 seções registrada em `aplicabilidade-42-secoes.csv`; as seções inaplicáveis permanecem justificadas.

## Implementação validada

- Endpoint de solicitações retorna DTO enxuto com Cliente, Veículo e Empresa associados pela mesma empresa. Service limita canais a SITE/APP e usa tenant autenticado.
- Tela consome só a projeção, filtra todos os estados, preserva data local, tem detalhe, erro/retry, restrição de ações por permissão e diálogo global único.
- Controller exige permissões distintas de leitura e alteração; service usa tenant junto ao id, protege transições e rejeita reprocessamento.
- Correções de contraste, nomes acessíveis e abertura por teclado passaram no axe WCAG A/AA nos temas claro e escuro.

## Evidências finais — 04/12/2026

- PostgreSQL DEV 16.16 em `127.0.0.1:5434/nerisys`; `SELECT 1`, 30 migrations até V385 e checksums Flyway confirmados; sem migration pendente.
- `AgendamentoSolicitacoesServiceTest`: 5/5; Angular Solicitações + rota: 9/9; `permission-guard.spec.ts`: 5/5; diálogo de confirmação: 6/6.
- Playwright com login real: 1/1. Validou projeção e massa DEV, busca, datas, status, detalhe, GET/PATCH com tenant divergente (403), transições e persistência, teclado, responsividade 320/768/1440 e axe. Cleanup da massa sintética passou.
- Tempos: Maven 6,355 s; Angular 19,24 s; guard 18,00 s; diálogo 15,77 s; Playwright 12,737 s de teste e 98 s com startup DEV (83 s).
- A suíte completa não foi repetida porque as correções ficaram limitadas aos recortes da tela e a testes unitários direcionados desses recortes.

## Bloqueio e próxima ação

O endpoint de veículos rejeitou a placa sintética com HTTP 400 (`Informe uma placa brasileira válida, como ABC1234 ou ABC1D23`). Após três tentativas para essa mesma causa, a tentativa adicional foi encerrada conforme o limite da metodologia. A spec foi restaurada à versão aprovada; teste unitário verifica a composição do nome e o SQL JPQL exige o mesmo tenant, mas falta evidência de execução com veículo persistido. Não há defeito funcional confirmado. Em uma próxima retomada, testar apenas esse join com placa válida e cleanup; não repetir os outros controles sem mudança relevante.

## Git

- Alterações preexistentes em Backoffice/Portal/Landing e imagens de Compras mantidas fora do escopo.
- Apenas arquivos da tela, dependências diretas, testes e evidências estão preparados para commit na branch indicada.
