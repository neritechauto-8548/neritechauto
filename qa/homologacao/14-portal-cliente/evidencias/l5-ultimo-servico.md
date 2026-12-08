# L5 — Último serviço no Início

- **Data:** 08/12/2026.
- **Branch:** `neritech/master`; continuidade a partir do commit L4 `7420b0e1`.
- **Commit L5:** [631e4323f5d945da7f3a7a57d7e95449630f1dac](https://github.com/neritechauto-8548/neritechauto/commit/631e4323f5d945da7f3a7a57d7e95449630f1dac).
- **Ambiente:** DEV local com autenticação real do Portal, Spring Boot, PostgreSQL 16.16/Testcontainers, Flyway V402, Next.js e Chromium.
- **Escopo:** completar a oitava cláusula de `RF-PORT-INI-001` e comprovar isolamento do novo resumo. Sem HML/PRD ou dados reais.
- **Skills utilizadas:** `$neritech-portal` v2.0.0 para continuidade e rastreabilidade; `$neritech-design` v1.1.0 para manter tokens, Tabler, shadcn/ui, acessibilidade e revisão dos temas. Competências complementares e limites do executor permanecem documentados em `competencias-disponibilidade.md`.

## Implementação

- O backend expõe `GET /v1/portal/servicos/ultimo`, protegido por sessão e vínculo ativo. A consulta filtra simultaneamente `empresa_id` e `cliente_id` derivados de `PortalEscopo`, associa o veículo pelos mesmos três identificadores e usa `data_entrega` como data de serviço concluído.
- A consulta escolhe a maior `data_entrega` (com desempate por ID), exclui orçamento, venda de produto e perda total, e não recebe identificador de OS do cliente. O DTO público contém somente placa, descrição do veículo e data; não expõe número de OS, valores, observações ou dados internos.
- O BFF valida o vínculo e normaliza o contrato, aplica `no-store` e preserva a resposta sem registro. A tela consulta cinco resumos em paralelo e mostra carregamento, indisponibilidade ou ausência de serviço sem fabricar dados.
- O cartão “Último serviço” usa `History` do Tabler e os componentes shadcn existentes; mantém as superfícies e cores semânticas do Design System. O formatador de data foi corrigido para tratar timestamps sem invalidar a renderização do restante da página.

## Controles e evidências

- `CT-PROJ-009` foi acrescentado como um controle de negócio antes não coberto pelos 170 casos originais. Ele trata uma única funcionalidade (exibir o último serviço concluído autorizado) e foi aprovado; os 170 controles existentes foram preservados. A matriz passa a ter **171 controles: 157 aprovados, 11 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados**; 169 são aplicáveis, com **157/169 = 92,9%** aprovados.
- Teste Spring/PostgreSQL direcionado: `ultimoServicoExigeVinculoAtivoEIsolaClienteEmpresa` passou **1/1** (método 35,73 s; Maven 45,762 s). Verificou resposta vazia quando não há entrega, seleção cronológica, orçamento/venda excluídos, dado de outra oficina com data posterior ignorado, payload mínimo, `Cache-Control: no-store`, 401 sem sessão e 404 para vínculo cruzado. Flyway validou e aplicou 47 migrations até V402.
- Playwright autenticado: `playwrightClienteAlteraPreferenciaOperacionalComAutenticacaoReal` passou **1/1** no reteste final (método 52,04 s; Maven 55,801 s). Comparou o dado mostrado com o endpoint BFF e conferiu data, veículo, placa, sete cartões, navegação das sete telas, reflow sem overflow em 320/768/1440 px, foco, contrastes selecionados em claro/escuro e telefone da oficina.
- `npm run typecheck`, `npm run build` (Next.js 16.4.3), `node --check FrontEnd/playwright/portal-preferencias-real-smoke.cjs` e `git diff --check` passaram.
- O primeiro E2E após a mudança falhou porque `dataCurta` tentava interpretar o timestamp inteiro como data. A correção passou a usar `YYYY-MM-DD`; o build e o E2E completo foram retestados e passaram. Essa falha foi mantida no relato, sem contar como aprovação.
- Capturas Chromium atualizadas e revisadas: `ui/portal-screen-inicio-light-1440.png` e `ui/portal-screen-inicio-dark-1440.png`. O cartão mostra data, veículo e placa; nenhum número de OS ou observação interna aparece. Como verificação de regressão visual do mesmo smoke, também foram revisadas as capturas atuais de Login claro, Veículos claro e Documentos escuro (estado vazio); elas não alteram os controles/homologação dessas telas.

## Rastreabilidade e percentuais

- `RF-PORT-INI-001`: **8/8 cláusulas funcionais demonstradas (100%)**; última cláusula ligada a `l5-ultimo-servico.md`.
- Consolidado funcional: **36/40 RF/RN = 90,0%**; com os quatro RNF: **36/44 = 81,8%**. Regras de negócio: **17/19 = 89,5%**. Não houve alteração que aprove controles RNF pendentes.
- Início: requisitos **8/8 (100%)**; testes diretos **5/5 (100%)**, incluindo o novo `CT-PROJ-009`; DS permanece **8/128 = 6,3%** no consolidado, com apenas DS-09 verificado nas oito unidades; homologação integral permanece **0/7 telas**.
- Os estados vazios/erro e a diferença entre homologação DEV, HML e PRD não alteram a aprovação geral: telas não estão integralmente homologadas e o parecer segue **NO-GO**.

## Aplicabilidade da metodologia de 42 seções

Aplicabilidade por seção em `aplicabilidade-l5-42-secoes.csv`. Regras de negócio, autorização, dados, API, PostgreSQL, segurança, UX, acessibilidade, build, Playwright, evidências e checkpoint foram avaliados. CRUD, integrações externas, dados de produção e relatórios foram considerados não aplicáveis a este lote, sem remover critérios da homologação geral.

## Próximo controle

Seguir por `CT-UI-007` nos componentes e estados ainda não medidos; reutilizar as capturas e medições já válidas. `CT-UI-006`, `CT-UI-008`, Design System transversal e as demais pendências continuam abertas. Não repetir os testes do último serviço enquanto a implementação relacionada não mudar.
