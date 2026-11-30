# Matriz de homologação — Gerenciamento de Clientes

**Data:** 30/11/2026
**Resultado geral:** **NÃO HOMOLOGADO**

| Área | Evidência disponível | Estado |
|---|---|---|
| Rotas e listagem | Rotas de listagem, cadastro, edição e detalhes encontradas; listagem server-side paginada e filtros básicos presentes no código | Parcial; fluxo não executado |
| Busca e filtros avançados | Busca por nome/documento e parâmetros avançados enviados ao servidor; há controles avançados desabilitados para campos ainda sem consulta implementada | Parcial |
| Colunas e preferências | Configuração de colunas e persistência local presentes; teste visual não passou do setup de autenticação | Não homologado |
| Cadastro PF/PJ e edição | Formulários e integração com serviços encontrados; teste Playwright existente cobre PF e PJ, mas não foi executado nesta rodada | Não homologado |
| Endereços, contatos, documentos e veículos | Endpoints e telas relacionados encontrados; não houve sessão autenticada nem prova de persistência nesta rodada | Não homologado |
| Categorias | Fluxo de categoria rápida e associação encontrado; escrita no backend não foi exercitada | Não homologado |
| Exclusão e integridade | Serviço bloqueia remoção quando há vínculos relevantes e o frontend usa confirmação; não foi validado ponta a ponta | Não homologado |
| Importação, relatórios e indicadores | Indicadores: cálculo unitário passou; importação e relatórios não foram executados ponta a ponta | Não homologado |
| Permissões e multiempresa | Controller usa autorização e serviços aplicam escopo empresarial em partes do domínio; faltou teste cruzado entre empresas | Não homologado |
| Tema escuro e responsividade | Há teste Playwright de tema/toast e regras responsivas no código; a autenticação impediu execução. O build Angular passou | Não homologado |
| Acessibilidade | Sem auditoria automatizada/manual concluída | Pendente |
| Performance | Reduzidas chamadas desnecessárias de contatos/veículos no desktop quando as respectivas colunas estão ocultas; não há medição de carga nem endpoint de resumo em lote | Parcial |
| Banco e migrações | DEV protegido em Flyway 384; nenhuma migração foi executada; banco isolado de teste indisponível | Não homologado |
| Testes automatizados | Build Angular e compilação backend passam; 292/303 testes unitários passaram (11 falhas em outras áreas); testes específicos da listagem passaram (4/4); Playwright interrompido no login; Maven Surefire bloqueado por TLS | Insuficiente |
| Dados sintéticos e limpeza | Nenhum dado foi inserido nesta rodada | Pendente |
| Commit | A entrega será registrada em commit separado; alterações preexistentes de outros módulos permanecem fora dele | Separado |

## Critério de encerramento

A tela só deve ser considerada homologada depois de todos os itens críticos serem executados com evidência e os fluxos de escrita usarem dados sintéticos com limpeza confirmada. A existência de rotas, componentes ou build verde não substitui essa validação.
