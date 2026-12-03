# Homologação — Cotações

## Identificação

- Alvo: Cotações no SaaS Backoffice; rotas `/produtos-servicos/cotacoes` e `/produtos-servicos/cotacoes/:id`.
- Branch: `neritech/master`; base de execução: `e8c996d261df6e0007b8c106c686499b28bd3b21`.
- Ambiente exclusivo: Codex Cloud DEV; PostgreSQL 16.16 `127.0.0.1:5434/nerisys`, backend :8080, Angular :4200. Flyway V385/30 migrations e nenhuma pendência; PostgreSQL/API/Angular health passou em 2026-12-03.
- Evidências: `matriz-cotacoes.csv`, `evidencias/aplicabilidade-42-secoes.csv`, `evidencias/desempenho-aplicabilidade.json` e `evidencias/execucao-2026-12-03.md`.
- Commit publicado: `24842ad4 feat(cotacoes): secure and homologate DEV workflow` em `origin/neritech/master`.
- Arquivos preexistentes fora do escopo preservados e não incluir no commit: `Backoffice/next-env.d.ts`, `PortalCliente/next-env.d.ts`, `landpage/next-env.d.ts`, `Backoffice/tsconfig.tsbuildinfo`.

## Escopo validado

Listagem/pesquisa, detalhe, criar/editar/excluir, seleção de peças/insumos, consulta de itens O.S., funcionário, fornecedor, validação de campos/quantidade, isolamento por tenant, permissões, erro/retry, persistência e UX acessível/responsiva. Dependências diretas: catálogo, O.S., fornecedores, funcionários e PostgreSQL.

Compras, oferta/preço externo, envio de mensagem/documento, cancelamento de envio e conversão em pedido de compra não foram inventados nem executados. A interface deixa “Pedido de cotação” desabilitado e não há API/contrato para esse ciclo.

## Estado das cinco etapas

1. **Analisar — concluída.** Cadeia de rotas, componente, service, controller/SQL, tabelas e permissões analisados; aplicabilidade das 42 seções registrada. Não aplicáveis: 02, 10, 33 e 35.
2. **Implementar e corrigir — concluída no escopo verificável.** Controller valida tenant autenticado, permissões, referências e quantidades; gravação transacional; service frontend falha fechado sem tenant; UI diferencia estados e erros, usa confirmação global e agora mostra campos estáticos a usuários sem permissão de edição.
3. **Testar e retestar — concluída.** Controller 1/1; service Angular 2/2; interface de permissão + guard 7/7; Playwright DEV final 4/4; build Angular passou após a alteração de permissões.
4. **Validar — concluída.** Persistência confirmada por API/JDBC; PostgreSQL DEV íntegro e Flyway sem pendências; fixtures sintéticos limpos.
5. **Homologar — parcial por bloqueio de produto.** Matriz: 18 APROVADOS, 1 BLOQUEADO (CT-11), sem REPROVADOS ou PENDENTES. Não declarar 100% enquanto não houver contrato do fluxo “Pedido de cotação”.

## Estado final

- `git diff --check`, build Angular e testes direcionados passaram.
- Commit `24842ad4` criado e publicado com push normal em `origin/neritech/master`.
- As quatro alterações preexistentes fora do escopo permaneceram sem stage.
- O único próximo passo para homologação integral é a definição do contrato de envio/cancelamento/compra que desbloqueie CT-11.
