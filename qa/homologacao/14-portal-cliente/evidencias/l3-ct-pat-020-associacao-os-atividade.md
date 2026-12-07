# CT-PAT-020 — associação OS/atividade consistente

- **Status:** APROVADO.
- **Critério:** ao criar OS pela atividade, empresa, cliente, veículo, status e número devem corresponder; uma atualização da atividade não pode trocar cliente/veículo e deixar a OS vinculada divergente.
- **Defeito reproduzido:** antes da correção, a API aceitava atualizar cliente e veículo da atividade vinculada (HTTP 200), enquanto a OS mantinha a associação antiga.
- **Correção:** `PatioAtividadeService` bloqueia a linha da OS e rejeita com HTTP 409 qualquer edição que tente separar cliente/veículo, também identificando associação já divergente. Campos não relacionados continuam editáveis.
- **Teste integrado:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#atividadeVinculadaMantemClienteEVeiculoDaOrdemDeServico'` — 1/1 passou; PostgreSQL 16.16/Testcontainers, Flyway V394; método 39,42 s, Maven 44,634 s.
- **Resultado no PostgreSQL:** criação pela rota de Pátio vinculou uma atividade a exatamente sua OS, com mesma empresa, cliente, veículo, status e número. A tentativa autenticada de trocar cliente/veículo recebeu 409; atividade e OS preservaram a associação e a versão 0.
- **Ambiente:** banco efêmero Testcontainers. Nenhuma escrita persistente em DEV, HML ou PRD; nenhuma migration adicionada.
