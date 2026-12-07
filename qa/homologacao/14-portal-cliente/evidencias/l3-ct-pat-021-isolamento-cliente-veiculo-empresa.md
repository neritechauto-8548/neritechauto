# CT-PAT-021 — cliente, veículo e empresa cruzados negados

- **Status:** APROVADO.
- **Critério:** rotas do Pátio e do Portal devem validar conjuntamente empresa e titularidade; IDs de outro cliente/empresa não podem criar, editar ou consultar dados.
- **Teste integrado:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#clienteVeiculoEEmpresaCruzadosSaoNegadosNoPatioEPortal'` — 1/1 passou em PostgreSQL 16.16/Testcontainers, Flyway V394; método 39,24 s, Maven 46,554 s.
- **Criação/edição do Pátio:** veículo de outro cliente na mesma empresa e veículo de outra empresa foram rejeitados com HTTP 422. Atualização com veículo pertencente a outro cliente também recebeu 422 e não alterou a atividade válida, sua versão ou associação cliente/veículo.
- **Leitura isolada:** usuário interno da empresa B não leu atividade da empresa A (404). Credencial Portal A não consultou veículo B e credencial Portal B não consultou veículo A (404 em ambos os casos).
- **Persistência:** atividade válida permaneceu ligada ao cliente e veículo da empresa A; veículo continuou pertencendo ao cliente correspondente. Nenhuma associação inválida foi persistida.
- **Ambiente:** somente Testcontainers/PostgreSQL efêmero; sem escrita persistente em DEV, HML ou PRD.
