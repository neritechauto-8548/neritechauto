# L3 — CT-PROJ-007: recomendação de manutenção somente quando registrada

- **Data:** 07/12/2026 UTC.
- **Branch/base:** `neritech/master`, após o resultado CT-PROJ-006.
- **Objetivo:** mostrar ao cliente as recomendações de próxima manutenção registradas pela oficina para o veículo autorizado.
- **Critério de aceitação:** quando `proxima_revisao_km` e/ou `proxima_revisao_data` tiver valor persistido, a API/BFF e a lista do Portal mostram somente o(s) valor(es) existente(s); quando ambos são nulos, o Portal não apresenta recomendação. Não calcular vencimento nem sugerir manutenção a partir da quilometragem atual.
- **Resultado esperado:** a tela apresenta recomendações informadas pela oficina e não inventa conteúdo ausente.

## Fonte e execução

- **Decisão de produto:** a página canônica `02. Portal do Cliente` registra a Decisão 07 — Meus veículos — como aprovada em 05/12/2026: recomendações de próximas manutenções registradas pela oficina devem ser consultáveis. A página `Veículos e histórico` delimita que veículos e dados de histórico vêm do Sistema de Gestão e exigem autorização. Fonte consultada em 07/12/2026; essas decisões definem o TO-BE, enquanto o teste abaixo comprova o comportamento executado.
- **Teste integrado direcionado:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout' '-Dportal.playwright.enabled=true'` — **1 passou, 0 falhas/erros**. Método 73,717 s; conjunto Surefire 111,704 s; total Maven 2:02 min.
- **Ambiente:** Spring Boot real, sessão Portal autenticada, Chromium/Playwright, PostgreSQL 16.16/Testcontainers e Flyway V400 (45 migrations; validação 0,041 s e aplicação 3,058 s). Nenhuma escrita em DEV persistente, HML ou PRD.
- **Persistência:** a fixture autorizada contém `proxima_revisao_km=20000` e `proxima_revisao_data=2027-05-01`. A consulta final ao PostgreSQL confirmou os dois valores. Veículos criados sem recomendação mantiveram ambos nulos.
- **API/BFF:** a projeção do veículo é filtrada por empresa e cliente do vínculo ativo. O BFF normalizou a recomendação registrada como `20000` e `2027-05-01`; os dois veículos sem recomendação retornaram `null` nos campos correspondentes.
- **Interface:** o veículo com os dois valores mostra “Próxima manutenção informada pela oficina: 20.000 km · 01/05/2027”. Os veículos sem recomendação não exibem a linha. O texto informa a fonte e não calcula se a revisão está vencida. Captura `evidencias/ui/portal-quilometragem-zero-sem-medicao.png` inspecionada visualmente; ela também preserva os resultados do CT-PROJ-006.
- **Implementação:** `PortalVeiculoService` projeta os campos existentes da tabela `veiculos`; o DTO e o contrato BFF validam inteiro não negativo e data ISO válida. A página “Meus veículos” exibe a linha somente se ao menos um campo foi registrado. Nenhuma migration foi necessária.

## Aplicabilidade das 42 seções

- **Aplicáveis:** 01–07 (retomada, critério, matriz, contrato, implementação e evidência); 09 (valores de manutenção registrados); 11–12 e 14 (dados internos autorizados, projeção e navegação do veículo); 17–23 e 25–27 (API/BFF, persistência, PostgreSQL, isolamento e validação de contrato); 30 e 32 (conteúdo e estado sem dados); 36–42 (integração real, dados sintéticos, Playwright, regressão focada, captura, checkpoint e Git).
- **Não aplicáveis a este controle:** 08 e 10 (regras de execução do serviço e campos editáveis não alterados); 13 (busca e paginação não alteradas); 15–16 (ciclos de agenda/ordem de serviço não envolvidos); 24 (nenhuma permissão foi criada ou alterada); 28–29 e 31 (layout responsivo, tipografia e desempenho não são critérios específicos desta projeção); 33–35 (sem integração externa, relatório ou exportação).

## Homologação

**APROVADO** para CT-PROJ-007. O Portal exibe apenas a recomendação que a oficina registrou e mantém ausente qualquer recomendação quando os respectivos campos estão nulos.

- **Matriz:** CT-PROJ-007 `APROVADO`.
- **Próximo controle:** CT-PROJ-008 — DTO exclui comissionado, CPF e observações internas.
