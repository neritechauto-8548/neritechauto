# Veículos e histórico — checkpoint DEV

Data: 02/12/2026. Branch: `neritech/master`. Base: `68ab4079`.

Parecer: **PARCIAL / NÃO HOMOLOGADO**. O inventário abaixo é inicial, não representa contagem completa dos controles da tela. Não havia checkpoint específico anterior; a evidência de clientes e a spec existente foram reutilizadas.

| Controle | Aceite e resultado esperado | Resultado observado e evidência | Status |
|---|---|---|---|
| VH-01 CRUD e vínculo | Cadastro, pesquisa, edição e exclusão do veículo vinculado ao cliente persistem e são refletidos na interface | Login real + cenário Playwright `tests/04-clientes/veiculos-historico/veiculos.spec.ts` 2/2; cadastro, pesquisa, edição, exclusão e retorno à lista passaram no DEV | APROVADO |
| VH-02 Histórico vazio | Buscar placa cadastrada, abrir detalhe e mostrar ausência de passagens quando não existem OS | Mesmo cenário ampliado 2/2; pesquisa e detalhe exibiram estado vazio | APROVADO |
| VH-03 Histórico com OS | Dados e filtros das passagens reais correspondem às OS vinculadas | Sem evidência integrada nesta rodada | PENDENTE |
| VH-04 Permissões e isolamento | Operações respeitam permissões por perfil e tenant no frontend e backend | Evidências parciais de permissões de veículos em `qa-referencias/clientes/evidencias/rodada-homologacao-v1.3-2026-12-02.md`; falta validar o histórico e os demais perfis no escopo da tela | PENDENTE |
| VH-05 Relatórios | Filtros e conteúdo do PDF correspondem às passagens persistidas | Teste HTTP unitário existente simula resposta; falta execução integrada | PENDENTE |
| VH-06 Acessibilidade e responsividade | Teclado, nomes, contraste, reflow e tecnologias assistivas nos estados aplicáveis | Cadastro teve botão de salvar medido em 320/768/1440 px; revisão integral não executada | PENDENTE |
| VH-07 Campos, filtros e exceções | Campos e regras, limites, filtros e falhas relevantes têm critérios e evidências próprios | Inventário e validações adicionais por concluir; testes unitários existentes não foram reexecutados nesta rodada | PENDENTE |

PostgreSQL DEV 16.16 respondeu `SELECT 1`; 30 migrations Flyway até V385. Backend e Angular iniciados pelos scripts existentes; Playwright usou login real. O teste atualizado passou 2/2 em 35,8 s (129 s incluindo startup), sem falhas, skips ou instabilidade. A limpeza foi executada pelo `finally` do cenário. Sem HML/PRD e sem migração nova. Uma tentativa anterior foi interrompida pelo health check enquanto a porta Angular estava ocupada; não foi contada como teste executado.

Aplicabilidade das 42 seções: 01–16, 18–32, 35–42 são referências aplicáveis conforme critérios da tela; 17 aplica-se somente a dependências diretas (cliente e OS); 33, teste de carga, não é aplicável sem SLO ou mudança de desempenho; 34, disponibilidade de terceiros, não é aplicável à jornada interna executada. Itens não aplicáveis não constituem aprovação. Próximo passo: inventariar os campos e ações da listagem, cadastro e histórico; priorizar histórico com OS persistida, permissões/tenant e PDF, executando focos existentes e complementando lacunas.
