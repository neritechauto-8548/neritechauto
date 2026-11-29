# Matriz de cobertura Playwright

Inventário inicial: 31 arquivos de spec, 94 testes listados (282 execuções em 3 navegadores). O scaffold `example.spec.ts` foi preservado em `playwright/archive/` e removido da descoberta por apontar para Playwright.dev, fora do produto. A suíte trial/landing, antes numa configuração separada, agora também aparece na UI central. A configuração consolidada lista 381 execuções distribuídas por ambiente, perfil e navegador (inclui repetição intencional), em 33 arquivos. `dev-admin-chromium` lista 93 entradas, das quais 92 cenários de produto e 1 setup; landing tem 2 cenários e a verificação isolada da barreira PRD tem 1 cenário adicional. O inventário único funcional é de 94 cenários existentes/landing, sem contar setup e teste de proteção.

**Última validação de descoberta:** 29/11/2026. **Execução comprovada:** a verificação isolada de bloqueio PRD passou (1/1) e a landing passou (2/2) em 29/11/2026. As suítes de CRUD autenticado permanecem NÃO EXECUTADO: `127.0.0.1:4200` e `127.0.0.1:8080` não tinham listeners nesta validação. Nenhuma outra tela está marcada como aprovada ou reprovada sem evidência.

| Módulo | Tela / cobertura existente | Arquivos de teste | Cenários base | Categorias principais | Implementação | Execução / pendências |
|---|---|---|---:|---|---|---|
| 00-global | Setup de autenticação (9 projetos), proteção de escrita PRD | `playwright/setup/auth.setup.spec.ts`; `seguranca/protecao-ambientes.spec.ts` | 9 setups + 1 proteção | `@security`, sessão | IMPLEMENTADO | Proteção APROVADA (1/1); login por ambiente/perfil NÃO EXECUTADO sem serviços/credenciais. Navegação/permissões/multiempresa/design system ainda parciais. |
| 01-inicio | Visão geral | — | 0 | — | PENDENTE | IMPLEMENTAÇÃO FUTURA; sem cenário real. |
| 02-atendimento | Agenda, recepção/check-in, solicitações e entrega | — | 0 | — | PENDENTE | IMPLEMENTAÇÃO FUTURA; sem cenário real. |
| 03-oficina | Diagnósticos (2), checklist (2), orçamento (1), OS (3) | `diagnosticos/{smoke,crud}.spec.ts`; `inspecoes-checklists/{smoke,crud}.spec.ts`; `orcamentos/orcamentos.spec.ts`; `ordens-servico/ordens-servico.spec.ts` | 8 | smoke, CRUD, integração, formulários, visual | PARCIAL | NÃO EXECUTADO; backend e DB DEV exclusivo necessários; revisar API e limpeza das fixtures. |
| 04-clientes | Clientes (3), veículos (1) | `gerenciar-clientes/crud.spec.ts`; `veiculos-historico/veiculos.spec.ts` | 4 | CRUD, formulários, visual, negócio | PARCIAL | NÃO EXECUTADO; revisar importações de evidência e isolamento por empresa. |
| 05-crm | Informativos | `emails/informativos.spec.ts` | 1 | CRUD, integração, visual | PARCIAL | NÃO EXECUTADO; cenário exige dados/usuários de QA específicos e requer revisão de autenticação e limpeza. |
| 06-estoque-compras | Compras e acesso | `compras/{autenticacao,compras}.spec.ts` | 5 | smoke, permissões, CRUD, integração | PARCIAL | NÃO EXECUTADO; dados sintéticos e DB DEV exclusivo necessários. |
| 07-vendas | Venda direta | — | 0 | — | PENDENTE | IMPLEMENTAÇÃO FUTURA. |
| 08-financeiro | Contas, pagar/receber, movimentações, boletos, conciliação | — | 0 | — | PENDENTE | IMPLEMENTAÇÃO FUTURA. |
| 09-fiscal | Notas, manifestação, Sintegra, NCM e inutilização | — | 0 | — | PENDENTE | IMPLEMENTAÇÃO FUTURA; serviços fiscais em homologação. |
| 10-relatorios | Central de relatórios (10 cenários) | `central-relatorios/*.spec.ts` | 10 | leitura, integração, segurança | PARCIAL | NÃO EXECUTADO; cenários esperam tenant de QA (configurável por `PLAYWRIGHT_EXPECTED_TENANT_ID`) e dados de relatório. Marcados `@legacy-auth`, fora de HML/PRD até migrarem para sessão central. |
| 11-administração | Assinatura (1), empresa (6), funcionários/EPI (9), usuários (5), recursos (8), fornecedores (15), transportadoras (19) | `assinatura`, `empresa`, `pessoas-acessos`, `recursos-parceiros` | 63 | smoke, CRUD, formulários, permissões, visual, multiempresa | PARCIAL | NÃO EXECUTADO; exigir ambiente de teste segregado; revisar cenários e credenciais multiempresa. |
| 12-integrações | Lista/tema | `importacoes/integracoes.spec.ts` | 1 | smoke, visual, leitura | IMPLEMENTADO | NÃO EXECUTADO; sem integração externa real. |
| 13-processos-e2e | Processos completos | — | 0 | `@e2e` | PENDENTE | IMPLEMENTAÇÃO FUTURA. |
| 14-portal-cliente | Portal | — | 0 | — | PENDENTE | IMPLEMENTAÇÃO FUTURA; produto separado. |
| 15-landing-page | Cadastro trial com API mockada (2) | `cadastro-trial.spec.ts` | 2 | formulários, negócio, UI | APROVADO | 2/2 passaram via `qa:landing`; API mockada e servidor local isolado. |
| 16-backoffice | Backoffice | — | 0 | — | PENDENTE | IMPLEMENTAÇÃO FUTURA; módulo distinto. |

> Os números por tela acima são o inventário de cenários focados no projeto DEV/admin/Chromium, exceto setup, verificação de proteção e landing (listada separadamente). A lista completa do Playwright expande os casos por navegadores e perfis; use `yarn qa:list` para reproduzir a contagem após mudanças. A contagem inicial de 282 eram execuções (94 × 3 navegadores), não 282 cenários únicos.
