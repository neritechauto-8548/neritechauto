# Cadastros de recursos

## Escopo identificado

O item **Cadastros** em Recursos e parceiros abre `/produtos-servicos/recursos`. A entrada `/produtos-servicos/servicos` reutiliza a tela e inicia em Serviços. Ambas usam `RecursosComponent`, `RecursosApi` e a API `/v1/recursos`.

| Aba ou fluxo | Dados e operações | Persistência e consumidores |
| --- | --- | --- |
| Áreas | Descrição, situação, pesquisa, criação, edição, exclusão e exportação. | `departamentos_contabio`, compartilhada com funcionários, cargos, serviços e relatórios. |
| Subáreas | Linhas no drawer de área. Descrição, situação, inclusão, edição e remoção. | `subareas_oficina`, identificada pela área e pela empresa. |
| Serviços | Descrição, código tempário, área, unidade, tempo, vida útil, km, NBS, observações, status e valores. Listagem, filtros, detalhes, exclusão e exportação. | `servicos` e `precos_servico_empresa`. Consumidores incluem OS, orçamento, kits e relatórios. |
| Aplicações | Montadora, modelo e tempo. Inclusão, alteração do tempo e remoção no serviço. | `aplicacoes_servico_modelo`, `marcas_veiculos` e `modelos_veiculos`. Os catálogos de veículos permitem leitura global e privada. |
| Importação e preços em lote | CSV de serviços e preços e alteração de valor por área na oficina autenticada. | Mesmas tabelas de serviços e preços. A operação registra alterações em `logs_alteracoes`. |
| Acessórios | Descrição, comentário, padrão, checklist e situação. Cadastro, edição, exclusão, busca, filtros e colunas. | `acessorios_veiculo`. O checklist usa os cadastros ativos da própria empresa. |

## Execução

- Branch local `neritech/master`. Os serviços Angular e Spring Boot da homologação anterior responderam em loopback. A validação usa as duas oficinas fictícias nas bases locais de teste.
- Auditoria inicial localizou rotas sem o guard efetivo, listagens limitadas a mil itens sem paginação, validações de unicidade incompletas e edições sem conferência de versão em serviços e acessórios.
- As três abas e os cinco cadastros tiveram correções no frontend e no backend. A V16 foi aplicada nas bases locais de teste, com pré-verificação de duplicidades e vínculos.
- A integração Maven executou 29 testes com sucesso, incluindo concorrência de acessórios, preservação de vínculos, gravação de subárea ao importar, isolamento por empresa, edição por versão e tempo específico do modelo gravado em uma nova ordem de serviço.
- O Chromium confirmou os cinco cadastros nos fluxos principais, o checklist de acessórios no veículo, o CSV e preços em lote. As avaliações visuais incluem 320, 768 e 1440 px, modo negrito e zoom nativo de 200%.
- As duas oficinas passaram pelas 84 verificações de contrato HTTP. A execução registrada na matriz tem 253 aprovações, 57 pendências e 40 cruzamentos não aplicáveis.
- Próximo ponto de homologação integral é a sequência de permissões por ação, cancelamento, sessão expirada e falhas durante a gravação. A matriz documenta cada pendência.

## Endpoints e permissões

| Operação | Endpoint relativo a `/api/v1/recursos` | Permissão de negócio |
| --- | --- | --- |
| Listar ou consultar áreas | `GET /areas`, `/areas/pagina`, `/areas/{id}` | Administrador, `PS_LISTAR_SERV` ou `GERAL_CONFIG_SISTEMA`. |
| Editar área e subáreas | `POST /areas`, `PUT` ou `DELETE /areas/{id}` | Administrador ou `GERAL_CONFIG_SISTEMA`. |
| Listar e consultar serviços | `GET /servicos`, `/servicos/pagina`, `/servicos/{id}` | Administrador ou `PS_LISTAR_SERV`. |
| Escrever serviços | `POST /servicos`, `PUT` ou `DELETE /servicos/{id}` | Administrador ou permissão da ação `PS_INC_SERV`, `PS_EDIT_SERV` ou `PS_EXC_SERV`. |
| Preços e CSV | `GET /servicos/empresas`, `POST /servicos/precos-lote`, `POST /servicos/importar` | Listagem ou edição para consulta comercial, edição para o lote, inclusão para importar e configuração para criar classificações. Alterar preço de serviço existente exige edição. |
| Consulta de catálogos e aplicações | `GET /marcas`, `/modelos?marcaId=…`, `/servicos/{id}/aplicacoes` | Administrador ou `PS_LISTAR_SERV`. |
| Escrever aplicações | `POST /servicos/{id}/aplicacoes`, `PUT` ou `DELETE /servicos/{id}/aplicacoes/{aplicacaoId}` | Administrador ou `PS_EDIT_SERV`. |
| Listar e ler acessórios | `GET /acessorios`, `/acessorios/pagina`, `/acessorios/{id}` | Administrador, `PS_LISTAR_SERV` ou `GERAL_CONFIG_SISTEMA`. |
| Escrever acessórios | `POST /acessorios`, `PUT` ou `DELETE /acessorios/{id}` | Administrador ou `GERAL_CONFIG_SISTEMA`. |
| Checklist do veículo | `GET /acessorios/checklist` | Administrador ou permissão para cadastrar ou editar veículos. |

As subáreas usam o formulário e a versão da área. A interface de Serviço organiza o detalhe em Geral e Aplicações. Os recursos de apoio incluem preço por empresa, filtros avançados, edição e ordenação das colunas, confirmação compartilhada, download CSV e etapas de importação. A configuração de colunas é uma preferência local do navegador.
