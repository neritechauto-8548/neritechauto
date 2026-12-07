# L3 — CT-PROJ-003: somente veículo do cliente autorizado

- **Data:** 07/12/2026 UTC.
- **Branch/base:** `neritech/master`, após o commit `4b7e4032` (CT-PROJ-002).
- **Objetivo:** confirmar que a conta Portal lista o veículo associado ao cliente do vínculo ativo e não recebe veículos de outro cliente ou empresa.
- **Critério de aceitação:** a sessão autenticada com vínculo ativo retorna o veículo atual de seu cliente; tentativas com vínculo alheio, ausente ou suspenso/revogado não liberam dados. A UI mostra o veículo atual e não expõe dados de proprietário anterior.
- **Resultado esperado:** somente veículos dentro do escopo atual (`empresa_id` e `cliente_id`) são projetados no Portal.

## Execução e resultado

- **API e persistência:** reutilizado o teste focado `vinculoESeletorNaoConfiavelIsolaVeiculosEEstadosInativosBloqueiamDados`, registrado em `evidencias/l2-vinculo-veiculos.md`. A execução autenticada confirmou que cada cliente/oficina recebeu seu próprio veículo; vínculo alheio, identificador inventado e ausência do cabeçalho foram negados; vínculos suspensos e revogados deixaram de consultar veículos. O teste também confirmou a projeção sem observações internas.
- **Regra técnica conferida:** `PortalVeiculoController` exige vínculo ativo via `PortalEscopoService`; `PortalVeiculoService` restringe tanto a contagem quanto a listagem por `v.empresa_id = escopo.empresaId` e `v.cliente_id = escopo.clienteId`. Nenhuma alteração nesses arquivos ocorreu desde `74313339`.
- **Playwright real atualizado:** no reteste CT-PROJ-002, `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout` passou 1/1 com PostgreSQL 16.16/Testcontainers e login real. A mesma execução consultou o veículo `PW12345` vinculado ao cliente atual, confirmou que a resposta contém esse veículo, não contém os marcadores do proprietário anterior e omite os campos de histórico/identidade anterior; a tela mostrou o veículo atual. Isso cobre a versão atual da página, alterada posteriormente para o histórico de recepção.
- **Reuso:** o teste focado de API e o fluxo de mudança de proprietário foram reaproveitados porque os serviços de escopo/listagem e o critério de autorização não mudaram. O smoke Playwright acabou de ser executado após as alterações do controle anterior e revalidou a tela. Nenhuma suíte foi repetida exclusivamente para este controle.
- **Inspeção visual:** `evidencias/ui/portal-proprietario-anterior-nao-exposto.png` foi atualizada pelo Playwright e conferida; apresenta somente o veículo atual, sem nome/e-mail do proprietário anterior.
- **Resultado:** não foi identificado defeito de produto para este critério; nenhuma alteração de produção foi necessária.

## Aplicabilidade das 42 seções

- **Aplicáveis:** 01–07 (checkpoint, escopo, rastreabilidade e evidências); 12 e 14 (listagem/ciclo de vínculo); 17–23 e 25–27 (autenticação, API, banco, autorização, tenant e privacidade); 30 e 32 (exibição acessível dos dados); 36–42 (testes, reuso válido, validação e Git).
- **Não aplicáveis a este controle:** 08–11 e 13 (regras automotivas, campos/CRUD, máscaras e filtros não mudam a autorização); 15–16 (outras jornadas); 24 (nenhuma alteração de permissões de equipe); 28–29 (tipografia e formulários fora do critério); 31 e 33 (responsividade/desempenho não são requisitos desta projeção); 34–35 (sem integração, relatório ou exportação).

## Homologação

**APROVADO** para CT-PROJ-003. A autorização da listagem está escopada ao vínculo ativo, empresa e cliente; a sessão real exibiu o veículo do cliente atual e ocultou dados identificadores do proprietário anterior. A regra de transferência e preservação de privacidade continua rastreada separadamente em CT-PROJ-005.

- **Matriz:** CT-PROJ-003 `APROVADO`.
- **Próximo controle:** CT-PROJ-004 — imagem ausente sem dado fictício.
