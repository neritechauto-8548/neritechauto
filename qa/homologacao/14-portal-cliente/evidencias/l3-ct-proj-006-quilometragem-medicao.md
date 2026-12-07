# L3 — CT-PROJ-006: quilometragem zero padrão não prova medição

- **Data:** 07/12/2026 UTC.
- **Branch/base:** `neritech/master`, após `88144195` (CT-PROJ-005).
- **Objetivo:** distinguir o zero padrão gravado pelo banco de uma leitura de odômetro efetivamente registrada.
- **Critério de aceitação:** veículo criado sem quilometragem deve ter projeção Portal sem quilometragem e sem timestamp; zero informado explicitamente deve permanecer como `0 km` com data de registro; valores positivos legados continuam visíveis.
- **Resultado esperado:** a tela não apresenta um valor padrão como se fosse uma medição real.

## Execução e resultado

- **Teste direcionado:** `bash scripts/dev/test-backend.sh '-Dtest=PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout' '-Dportal.playwright.enabled=true'` — **1 passou, 0 falhas/erros**. Surefire registrou 60,452 s no método e 92,062 s no teste integrado.
- **Ambiente:** Spring Boot, autenticação real do Portal, Chromium/Playwright e PostgreSQL 16.16/Testcontainers; Flyway validou/aplicou 45 migrations até V400.
- **Causa e correção:** a coluna `veiculos.quilometragem_atual` tem `DEFAULT 0`, mas o Portal lia o valor bruto e descartava a data de medição. `PortalVeiculoService` agora projeta a última linha de `historico_quilometragem_veiculos`, inclusive zero registrado; sem histórico, só mantém um valor legado positivo e projeta zero padrão como `null`.
- **Persistência/API/BFF:** a execução criou um veículo sem enviar `quilometragemAtual` e outro com `quilometragemAtual: 0`. PostgreSQL confirmou zero padrão e nenhuma linha de histórico no primeiro; no segundo confirmou uma linha `CADASTRO` com zero. O BFF retornou `quilometragem` e `quilometragemRegistradaEm` nulos no primeiro e zero mais timestamp no segundo.
- **Interface:** Playwright confirmou ausência do rótulo de km para o veículo sem leitura e “0 km” para o zero medido. O veículo legado positivo permaneceu visível com “12.345 km”. A captura `evidencias/ui/portal-quilometragem-zero-sem-medicao.png` foi inspecionada visualmente.
- **Dados e ambiente:** fixtures e Flyway foram executados somente no PostgreSQL efêmero Testcontainers; nenhuma escrita em DEV persistente, HML ou PRD.

## Aplicabilidade das 42 seções

- **Aplicáveis:** 01–07 (retomada, critério individual, rastreabilidade, alteração e evidência); 09 (valor de odômetro); 11–12 e 14 (criação autenticada, projeção e histórico); 17–23 e 25–27 (persistência, consulta API/BFF, PostgreSQL, validação e contrato); 30 e 32 (apresentação do valor e estado vazio); 36–42 (integração, fixture sintética, teste, reuso, evidência, checkpoint e Git).
- **Não aplicáveis a este controle:** 08 e 10 (regras operacionais e limites de formulário não envolvidos); 13 (busca e paginação não alteradas); 15–16 (outros ciclos do produto); 24 (nenhum papel/permissão foi alterado); 28–29 e 31 (layout/responsividade não são critérios da representação do odômetro); 33–35 (sem carga, integração externa, relatório ou exportação).

## Homologação

**APROVADO** para CT-PROJ-006. A ausência de leitura não é apresentada como `0 km`, uma leitura zero explícita permanece visível e valores positivos legados continuam disponíveis.

- **Matriz:** CT-PROJ-006 `APROVADO`.
- **Próximo controle:** CT-PROJ-007 — manutenção recomendada somente se registrada.

## Reteste conjunto após CT-PROJ-007

O mesmo teste integrado foi executado novamente após a extensão do DTO de veículos para recomendações registradas: 1/1, 0 falhas/erros; 73,717 s no método, 111,704 s no conjunto Surefire e 2:02 min no Maven. As asserções de quilometragem sem leitura, zero explicitamente medido e valor positivo legado continuaram passando. A captura foi atualizada e também mostra a recomendação informada pela oficina, sem alterar os resultados deste controle.
