# Evidências de homologação — Contas

## Escopo e ambiente

- Data da execução final: 04/12/2026.
- Produto: SaaS Angular, rota `/financeiro/contas`, e endpoints de contas a pagar/receber consumidos diretamente pela tela.
- Branch: `neritech/master`.
- Ambiente: Codex Cloud DEV. HML e PRD não foram acessados.
- PostgreSQL DEV: `127.0.0.1:5434/nerisys`, versão 16.16; `SELECT 1` aprovado.
- Flyway: 30 migrations aplicadas, versão mais recente V385, sem pendências.
- Backend DEV: `127.0.0.1:8080/api`, readiness HTTP 200.
- Angular DEV: `127.0.0.1:4200/auth/login`, HTTP 200.
- Os serviços saudáveis foram reutilizados durante as execuções.

## Execuções finais

| Verificação | Resultado | Duração observada |
|---|---:|---:|
| Health de PostgreSQL, Flyway, backend e Angular | Aprovado | 1 s |
| Playwright de Contas com login administrativo real | 13/13 testes, incluindo setup de autenticação | 1,4 min |
| Testes unitários direcionados do backend (`ContasPagarServiceTest`, `ContasReceberServiceTest`) | 7/7, sem falhas | 6,98 s de Maven |
| Testes existentes de `permissionGuard` | 5/5 | 17,93 s, incluindo compilação Karma |
| Build Angular de desenvolvimento | Concluído | 54,53 s |

O Playwright usou a autenticação DEV existente, API real e PostgreSQL real. O teste da quitação executou uma baixa real e confirmou título e saída no fluxo de caixa. A falha do segundo item no cenário parcial foi simulada apenas no navegador para verificar a mensagem de resultado parcial; o primeiro item foi liquidado pelo backend real. Os testes removeram seus títulos sintéticos.

O build Angular concluiu sem erros. Foram exibidos avisos existentes de dados de compatibilidade do navegador desatualizados e de `@import` Sass depreciado em relatórios fora do escopo de Contas.

## Cobertura comprovada

- Rota protegida, redirecionamento de usuário anônimo, login real e autorização por perfil verificados com Playwright e os cinco testes do guard.
- Consulta paginada acima de 100 títulos: respostas das páginas 0 e 1, total da API e paginação visual de 25 linhas verificados.
- Filtros de tipo/status e intervalo de vencimento inclusivo verificados com registros sintéticos de início, limite e fim.
- Totais de pagar em aberto, receber em aberto, pago e recebido conciliados com todas as páginas da API.
- Criação, edição e exclusão de contas a pagar e a receber verificadas pela interface e consultadas novamente na API.
- Isolamento multiempresa verificado contra leitura e operações de escrita de outra empresa.
- Valores zero/negativos, descrição vazia, data obrigatória ausente e favorecido inexistente rejeitados sem persistência.
- Quitação real, sincronização com fluxo de caixa e feedback de resultado parcial verificados.
- Estados de vazio, falha de consulta, recuperação, feedback das ações, teclado, rótulos acessíveis e larguras de 320, 768 e 1440 px verificados.
- Regras de integridade de exclusão para títulos pagos e recebimentos parciais cobertas por testes unitários direcionados.

Após a suíte, consultas de verificação retornaram zero registros sintéticos remanescentes de Contas a pagar/receber.

## Controle bloqueado

`CT-16` permanece `BLOQUEADO`: o banco DEV não possui registros de referência em nenhuma empresa nas tabelas `contas_bancarias`, `departamentos_contabio`, `fin_plano_contas` ou `fin_formas_pagamento`. Sem opções reais não é possível demonstrar que cada filtro de classificação seleciona o título correto. O endpoint de departamentos inativa em vez de excluir fisicamente; criar essas referências apenas para o teste deixaria dados auxiliares persistentes no DEV. Nenhuma aprovação foi simulada. É necessário disponibilizar referências financeiras sintéticas de QA com limpeza reversível para concluir esse controle.

## Aplicabilidade das 42 seções

O catálogo foi usado seletivamente, sem executar atividades externas ao escopo. Foram classificadas 39 seções como aplicáveis e 3 como não aplicáveis: seção 10 (documentos mascarados), seção 34 (integrações externas não oferecidas pela tela) e seção 35 (impressão/exportação não oferecida pela tela).
