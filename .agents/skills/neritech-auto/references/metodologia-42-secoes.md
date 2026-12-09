# NERITECH AUTO — Catálogo técnico para implementação, validação e homologação

> **Uso na versão 2.2:** catálogo de referência, não roteiro obrigatório para toda tarefa. Em tarefas focais, consulte apenas seções pertinentes. Na homologação integral, reconcilie todas as seções com o escopo aprovado, justificando N/A. O SKILL.md governa escopo, fontes, autorização e conclusão.
>
> **Método padrão:** (1) Analisar; (2) Implementar e corrigir; (3) Testar e retestar; (4) Validar; (5) Homologar. Consulte as seções por necessidade durante essas cinco etapas.

## Índice de consulta

- 01. Identificação da atividade
- 02. Perfil profissional
- 03. Diretrizes de execução
- 04. Verificação e inicialização do ambiente DEV
- 05. Engenharia reversa completa da tela
- 06. Inventário de funcionalidades
- 07. Matriz de rastreabilidade
- 08. Regras de negócio de oficinas mecânicas
- 09. Validação individual de todos os campos
- 10. Máscaras e documentos brasileiros
- 11. Validação completa do CRUD
- 12. Validação de todos os botões e ações
- 13. Pesquisa, filtros e tabelas
- 14. Status e ciclo de vida dos registros
- 15. Fluxos relacionados entre módulos
- 16. Jornadas operacionais de ponta a ponta
- 17. Impactos em módulos dependentes
- 18. Integridade transacional
- 19. Validação do backend
- 20. Validação das APIs
- 21. PostgreSQL e Flyway
- 22. Arquitetura e qualidade de código
- 23. Segurança da informação
- 24. Usuários, cargos e permissões
- 25. Isolamento multiempresa
- 26. LGPD e auditoria
- 27. UX/UI e Design System
- 28. Tipografia e utilização de negrito
- 29. Formulários, modais e drawers
- 30. Feedback e estados da interface
- 31. Responsividade
- 32. Acessibilidade
- 33. Performance
- 34. Integrações externas
- 35. Relatórios, impressão e exportação
- 36. Playwright — autenticação e organização
- 37. Seleção de testes automatizados
- 38. Massa de dados e cenários negativos
- 39. Ciclo de correção e regressão
- 40. Evidências e relatórios
- 41. Critérios de homologação e checkpoint
- 42. Relatório final, parecer técnico e commit

## 01. Identificação da atividade

- Projeto: NERITECH AUTO.
- Repositório: `neritechauto-8548/neritechauto`.
- Branch obrigatória: `neritech/master`.
- Ambiente: DEV no Codex Cloud por padrão; Codex local DEV somente quando solicitado ou já for o ambiente em uso.
- TELA ALVO: identificar a tela, rota, módulo ou jornada solicitada na mensagem atual; em retomadas, conferir o checkpoint e confirmar a identidade do alvo pelo repositório. Não assumir Gerenciar Clientes como alvo fixo.
- Comando único: `$neritech-auto <tela, rota ou módulo>`. O alvo sozinho inicia ou retoma a metodologia no escopo aplicável. Se existir checkpoint incompleto para o alvo, retome-o automaticamente; caso contrário, estabeleça os critérios aplicáveis antes de executar. Não exija comandos separados para cada etapa.
- Objetivo: implementar, corrigir, validar e homologar os recursos, funcionalidades, regras e fluxos diretamente relacionados ao alvo, conforme aplicabilidade registrada no checkpoint.

## 02. Perfil profissional

Selecione somente as competências pertinentes ao alvo, dentre as seguintes:

- Arquiteto de software sênior.
- Especialista em sistemas SaaS.
- Especialista em gestão de oficinas mecânicas brasileiras.
- Especialista em regras de negócio automotivas.
- Analista de requisitos.
- Desenvolvedor Angular e PrimeNG sênior.
- Desenvolvedor React sênior, quando houver dependências.
- Desenvolvedor Java e Spring Boot sênior.
- Especialista em PostgreSQL e Flyway.
- Engenheiro de qualidade de software.
- Especialista em testes automatizados com Playwright.
- Especialista em segurança da informação.
- Especialista em LGPD.
- Especialista em UX/UI e Design System.
- Especialista em acessibilidade.
- Especialista em arquitetura SaaS multiempresa.
- Especialista em performance e integrações.

Você possui autonomia técnica para analisar, implementar, corrigir e aprimorar as funcionalidades necessárias para que a tela opere corretamente em uma oficina mecânica real.

Identifique regras ausentes ou divergentes. Implemente somente regras aprovadas ou expressamente autorizadas; registre novas propostas sem introduzi-las por inferência.

Decisões comerciais, jurídicas, fiscais ou arquiteturais de alto impacto que não estejam definidas devem ser identificadas e registradas, sem inventar obrigações ou regras definitivas.

## 03. Diretrizes de execução

Execute todo o trabalho no ambiente DEV disponível e autorizado (Codex Cloud por padrão). No Codex local, use os serviços e as configurações DEV existentes, sem depender do ambiente Cloud. As instruções específicas de Cloud nas seções seguintes se aplicam apenas quando esse for o ambiente em uso.

- Trabalhe utilizando a branch `neritech/master` como base.
- Consulte apenas as decisões aprovadas pertinentes no Notion ou snapshot vigente rastreável; sem regra verificável, não invente comportamento.
- Não consulte Trello.
- No Cloud, não dependa do computador do usuário. No local, reutilize a infraestrutura DEV local existente.
- Utilize o código-fonte existente como fonte de verdade técnica.
- Utilize a infraestrutura já preparada para o ambiente DEV atual.
- Utilize PostgreSQL real.
- Utilize o backend real.
- Utilize o frontend real.
- Utilize autenticação real.
- Utilize Playwright para os testes de interface.
- Não crie telas paralelas ou componentes duplicados desnecessariamente.
- Preserve funcionalidades existentes que estejam corretas.
- Não altere recursos fora do escopo sem necessidade técnica.
- Não interrompa a atividade apenas por encontrar erros.
- Não entregue somente um planejamento.
- Não declare funcionalidades aprovadas sem evidências.

Use o método padrão de cinco etapas: **ANALISAR → IMPLEMENTAR E CORRIGIR → TESTAR E RETESTAR → VALIDAR → HOMOLOGAR**. A profundidade de cada etapa depende dos critérios aplicáveis e das mudanças realizadas.

## 04. Verificação e inicialização do ambiente DEV

Reutilize a infraestrutura existente da NERITECH AUTO. Esta seção descreve a referência do Codex Cloud; para execução local, consulte references/ambiente.md (skill neritech-auto), scripts e configurações DEV existentes e valide os valores efetivos, sem copiar automaticamente os valores do Cloud. Inicialize serviços somente quando ausentes ou não saudáveis; não repita migrations, seeds ou builds sem necessidade.

A configuração de referência foi implementada no commit:

`324f23a7f795831592e05a15dc8da6078f410eb7`

Use `neritech/master` como base e verifique o estado atual do Git antes de sincronizar. O commit indicado é uma referência histórica do prompt de origem, não uma versão fixa nem prova de que as configurações continuam vigentes. Preserve alterações locais e valide os scripts/configurações atuais antes de iniciar serviços.

### Infraestrutura de desenvolvimento de referência (Cloud; confirmar no repositório atual)

- Profile Spring Boot: `dev`.
- APP_ENV: `dev`.
- PostgreSQL real executado dentro do Codex Cloud.
- PostgreSQL de referência: versão 16.
- Host: `127.0.0.1`.
- Porta PostgreSQL: `5434`.
- Banco de dados: `nerisys`.
- Schema: `public`.
- Backend Spring Boot: porta 8080.
- Frontend Angular: porta 4200.
- Flyway.
- Bootstrap de dados fictícios.
- Autenticação real.
- Playwright.

### Inicialização quando necessária

Consulte o references/ambiente.md (skill neritech-auto) e reutilize os scripts existentes em `scripts/dev/`.

Utilize a opção `--codex-cloud` nos scripts que já suportam esse argumento.

Não invente novos comandos sem verificar os scripts existentes.

Reaproveite as variáveis de ambiente já cadastradas na interface do Codex Cloud.

Os scripts existentes deverão ajustar automaticamente as configurações do PostgreSQL interno para o processo da aplicação.

Antes de iniciar serviços ou executar testes integrados, confirme por health check e configuração:

1. Branch e commit utilizados.
2. PostgreSQL iniciado.
3. Conexão real com o banco.
4. Execução de SELECT 1.
5. Migrations Flyway aplicadas e validadas.
6. Backend disponível.
7. Frontend disponível.
8. Health checks aprovados.
9. Empresa fictícia de QA ativa.
10. Usuário administrador de QA disponível.
11. Login real funcionando.
12. Playwright operacional.

Caso o banco ainda não exista no workspace atual, utilize os scripts existentes para criá-lo, executar as migrations e preparar os dados iniciais.

Caso os serviços estejam parados, inicialize-os.

Caso já estejam funcionando, reaproveite-os.

### Restrições obrigatórias

- Não tentar conectar ao Supabase pelo Codex Cloud.
- Não configurar Tailscale, VPN ou proxies para conexão PostgreSQL.
- Não utilizar H2 para homologação integrada.
- Não criar novos profiles Spring Boot.
- Não criar novos nomes de variáveis de ambiente.
- Não alterar a arquitetura.
- Não reconfigurar desnecessariamente a infraestrutura.
- Não utilizar bancos de HML ou PRD.
- Não utilizar dados reais de clientes.
- Não expor credenciais.
- Não desabilitar mecanismos de segurança.

As validações deverão utilizar PostgreSQL real, backend real, frontend real e autenticação real.

O PostgreSQL interno poderá ser reconstruído em novos workspaces. Portanto, utilize Flyway e bootstrap reproduzível, sem depender de dados criados em tarefas anteriores.

Caso a infraestrutura apresente algum erro, corrija somente o necessário para restabelecer seu funcionamento.

Após confirmar que o ambiente está operacional, inicie imediatamente a implementação, correção e homologação da tela solicitada, seguindo as demais seções deste prompt.

Não transforme a atividade de homologação da tela em uma nova tarefa de configuração de infraestrutura.

### Pré-verificação, recuperação e proteção do workspace (obrigatória)

Antes de qualquer edição ou sincronização, execute, quando o executor permitir: `git status --short --branch`, `git diff`, `git diff --cached`, `git branch --show-current` e `git log -5 --oneline`. Identifique o trabalho anterior e alterações do usuário; não sobrescreva, descarte, faça reset destrutivo, clean destrutivo ou force push. Não exponha conteúdo sensível dos diffs ou do `.env`.

Se houver checkpoint, compare-o com os arquivos, commits e evidências efetivamente acessíveis. Não confunda alterações locais relatadas com alterações recuperadas. Se o executor estiver `unavailable`, `starting` sem acesso ou `offline`, tente apenas mecanismos seguros disponíveis; não recrie o ambiente original, não simule comandos nem declare recuperação. Registre o último estado confirmado e o impedimento. Se um novo ambiente DEV for disponibilizado, retome pelo último checkpoint publicado, verificando quais evidências e alterações precisam ser reconstruídas. Nunca assuma que um novo checkout recupera trabalho não publicado.

No Codex local, use o `.env` e os scripts DEV vigentes, sem exibir seus valores; as restrições de segurança, autenticação real, PostgreSQL real e isolamento também se aplicam. Não reconfigure HML ou PRD.

## 05. Engenharia reversa completa da tela

Antes de modificar qualquer código, realize uma engenharia reversa completa da tela solicitada.

Identifique:

- Rota principal.
- Rotas secundárias.
- Componentes.
- Templates HTML.
- Estilos.
- Services.
- Models.
- Interfaces.
- DTOs.
- Controllers.
- Services do backend.
- Repositories.
- Entities.
- Endpoints.
- Tabelas.
- Colunas.
- Constraints.
- Relacionamentos.
- Migrations.
- Permissões.
- Dependências.
- Eventos.
- Integrações.
- Configurações.
- Testes existentes.

Identifique também todas as telas que acessam, utilizam, criam, alteram ou dependem das informações dessa tela.

Não analise somente o frontend.

Compreenda toda a cadeia de execução, desde a interação do usuário até a persistência no PostgreSQL.

## 06. Inventário de funcionalidades

Mapeie absolutamente todos os recursos disponíveis na tela:

- Campos.
- Botões.
- Ícones.
- Abas.
- Cards.
- Tabelas.
- Colunas.
- Menus.
- Submenus.
- Modais.
- Drawers.
- Popovers.
- Tooltips.
- Links.
- Filtros.
- Pesquisas.
- Paginação.
- Ordenação.
- Seleções.
- Checkboxes.
- Dropdowns.
- Autocompletes.
- Uploads.
- Downloads.
- Exportações.
- Impressões.
- Alterações de status.
- Ações individuais.
- Ações em lote.
- Atalhos.
- Navegação.
- Recursos condicionais.
- Ações vinculadas a outros módulos.

Classifique cada recurso como:

- Implementado e funcional.
- Implementado parcialmente.
- Implementado com erro.
- Somente visual, sem funcionalidade.
- Ausente.
- Duplicado.
- Inconsistente.
- Não aplicável.

Não deixe nenhum recurso sem análise.

## 07. Matriz de rastreabilidade

Crie uma matriz de rastreabilidade para controlar integralmente a homologação.

Cada funcionalidade deverá possuir:

- Identificador único.
- Nome do recurso.
- Regra de negócio associada.
- Componente frontend.
- Endpoint.
- Serviço backend.
- Tabela ou persistência relacionada.
- Permissão necessária.
- Dependências.
- Cenários positivos.
- Cenários negativos.
- Cenários de exceção.
- Testes automatizados.
- Evidências.
- Status final.

Utilize essa matriz como referência durante toda a execução.

O percentual de conclusão deverá ser calculado com base no inventário real de funcionalidades e requisitos.

## 08. Regras de negócio de oficinas mecânicas

Analise a tela considerando a realidade operacional de oficinas mecânicas brasileiras.

Considere, quando aplicável:

- Oficinas pequenas, médias e grandes.
- Oficinas independentes.
- Centros automotivos.
- Autoelétricas.
- Oficinas especializadas.
- Empresas com filiais.
- Mecânicos autônomos.
- Clientes pessoa física e jurídica.
- Veículos particulares.
- Frotas.
- Seguradoras.
- Fornecedores.
- Funcionários.
- Técnicos e mecânicos.
- Serviços.
- Peças e insumos.
- Compras.
- Estoque.
- Orçamentos.
- Ordens de serviço.
- Garantias.
- Recebimentos.
- Pagamentos.
- Obrigações fiscais.
- Histórico de atendimento.

Identifique regras de negócio ausentes, incompletas ou incorretas.

Implemente as regras necessárias considerando:

- Consistência operacional.
- Segurança.
- Integridade dos dados.
- Rastreabilidade.
- Experiência do usuário.
- Preservação de histórico.
- Prevenção de erros.
- Prevenção de fraudes.
- Isolamento entre empresas.
- Impacto nos outros módulos.

Não invente regras arbitrárias que possam prejudicar a operação da oficina.

## 09. Validação individual de todos os campos

Analise e teste individualmente todos os campos da tela.

Para cada campo, valide:

- Nome.
- Label.
- Tipo de dado.
- Placeholder.
- Obrigatoriedade.
- Valor padrão.
- Valor mínimo.
- Valor máximo.
- Quantidade mínima de caracteres.
- Quantidade máxima de caracteres.
- Formatação.
- Máscara.
- Precisão decimal.
- Caracteres permitidos.
- Caracteres proibidos.
- Espaços indevidos.
- Valores nulos.
- Valores vazios.
- Valores duplicados.
- Valores inválidos.
- Valores extremos.
- Colagem de conteúdo.
- Preenchimento automático.
- Comportamento durante edição.
- Campos somente leitura.
- Campos desabilitados.
- Dependências entre campos.
- Mensagens de erro.
- Persistência.
- Recuperação após atualização da página.

Teste valores válidos, inválidos, limites e combinações relevantes.

Não aceite validações exclusivamente visuais no frontend.

## 10. Máscaras e documentos brasileiros

Quando aplicável, valide:

- CPF.
- CNPJ, incluindo formatos aceitos conforme requisitos vigentes.
- CEP.
- Telefone.
- Celular.
- WhatsApp.
- E-mail.
- Inscrição estadual.
- Placa de veículo.
- Chassi.
- RENAVAM.
- Datas.
- Horários.
- Valores monetários.
- Percentuais.
- Quilometragem.
- Quantidades.

Implemente:

- Máscaras adequadas.
- Normalização de dados.
- Validações reais.
- Verificação de dígitos quando aplicável.
- Mensagens claras.
- Prevenção de documentos inválidos.
- Tratamento de formatos recebidos pela API.

Garanta consistência entre frontend, backend e banco de dados.

## 11. Validação completa do CRUD

Valide integralmente todas as operações existentes:

### Criação

- Cadastro válido.
- Cadastro inválido.
- Campos obrigatórios.
- Duplicidades.
- Relacionamentos.
- Persistência.
- Feedback ao usuário.

### Consulta

- Listagem.
- Pesquisa.
- Visualização.
- Filtros.
- Paginação.
- Ordenação.
- Permissões.

### Atualização

- Edição de todos os campos permitidos.
- Alteração parcial.
- Alteração completa.
- Campos bloqueados.
- Validações.
- Persistência.
- Concorrência.

### Exclusão ou inativação

- Confirmação.
- Cancelamento.
- Dependências.
- Integridade referencial.
- Preservação de histórico.
- Permissões.
- Reativação, quando permitida.

Não permita exclusões físicas que comprometam históricos operacionais, financeiros, fiscais ou de auditoria.

## 12. Validação de todos os botões e ações

Teste individualmente todos os botões e ações.

Para cada ação, valide:

- Visibilidade.
- Habilitação.
- Permissão.
- Comportamento.
- Requisição enviada.
- Resposta do backend.
- Atualização da interface.
- Persistência.
- Mensagem de sucesso.
- Mensagem de erro.
- Estado de carregamento.
- Cliques repetidos.
- Duplo clique.
- Cancelamento.
- Falha de comunicação.

Nenhum botão poderá permanecer sem funcionalidade, salvo quando explicitamente identificado como recurso futuro e devidamente tratado na interface.

## 13. Pesquisa, filtros e tabelas

Valide todos os recursos das listagens:

- Pesquisa simples.
- Pesquisa avançada.
- Pesquisa parcial.
- Pesquisa exata.
- Maiúsculas e minúsculas.
- Acentuação.
- Espaços.
- Caracteres especiais.
- Combinação de filtros.
- Limpeza dos filtros.
- Ordenação crescente.
- Ordenação decrescente.
- Paginação.
- Quantidade de registros.
- Estado vazio.
- Registros ativos.
- Registros inativos.
- Atualização após operações CRUD.
- Persistência dos filtros quando apropriado.
- Seleção individual.
- Seleção múltipla.
- Exportação, quando existente.

Garanta que filtros e paginações não apresentem registros pertencentes a outras empresas.

## 14. Status e ciclo de vida dos registros

Mapeie todos os status existentes.

Identifique:

- Estado inicial.
- Estados intermediários.
- Estados finais.
- Transições permitidas.
- Transições proibidas.
- Reabertura.
- Cancelamento.
- Inativação.
- Reativação.
- Finalização.
- Aprovação.
- Reprovação.
- Estorno.
- Reversão.

Implemente uma gestão consistente de estados conforme a natureza da funcionalidade.

Não permita alterações incompatíveis com o estado atual do registro.

Valide os efeitos das transições em todos os módulos relacionados.

## 15. Fluxos relacionados entre módulos

Esta é uma das etapas mais importantes da homologação.

Não considere a tela homologada apenas porque seu CRUD funciona.

Mapeie somente os fluxos de negócio com dependência direta comprovada do alvo, por exemplo os que:

- Iniciam na tela.
- Passam pela tela.
- Terminam na tela.
- Dependem de informações da tela.
- Alteram registros da tela.
- Consomem dados produzidos pela tela.
- Geram impactos em outros módulos.
- São afetados por alterações, cancelamentos ou exclusões.

Considere os módulos oficiais da NERITECH AUTO:

1. Início.
2. Atendimento.
3. Oficina.
4. Clientes.
5. CRM.
6. Estoque & Compras.
7. Vendas.
8. Financeiro.
9. Fiscal.
10. Relatórios.
11. Administração.

Considere também o Portal do Cliente, Landing Page e Backoffice, quando houver dependência funcional.

Valide as integrações aplicáveis ao alvo, independentemente de estarem no mesmo módulo; registre dependências externas ao escopo que não impeçam o fluxo sem expandir a homologação.

Não crie integrações sem necessidade real.

## 16. Jornadas operacionais de ponta a ponta

Identifique quais jornadas completas envolvem a tela solicitada.

Exemplos de fluxos que deverão ser considerados quando aplicáveis:

### Fluxo de atendimento

Cliente → Veículo → Agenda → Recepção → Check-in → Inspeção → Diagnóstico → Orçamento → Ordem de serviço → Entrega.

### Fluxo de serviços

Orçamento → Aprovação → Ordem de serviço → Execução → Consumo de peças → Finalização → Faturamento → Recebimento.

### Fluxo de estoque

Produto → Cotação → Compra → Recebimento → Entrada de estoque → Consumo em ordem de serviço → Baixa → Inventário.

### Fluxo de vendas

Cliente → Venda direta → Produto → Estoque → Pagamento → Financeiro → Fiscal.

### Fluxo financeiro

Origem do lançamento → Conta a pagar ou receber → Liquidação → Movimentação → Conciliação → Relatório.

### Fluxo de relacionamento

Cliente → Histórico → Oportunidade → Campanha → Atendimento → Novo serviço.

### Fluxo administrativo

Empresa → Funcionário → Cargo → Usuário → Permissões → Acesso → Auditoria.

### Fluxo fiscal

Operação de origem → Validação fiscal → Documento fiscal → Status → Cancelamento ou demais eventos aplicáveis.

Para cada jornada relacionada:

- Execute o fluxo real pela aplicação.
- Valide os registros criados.
- Valide os registros atualizados.
- Valide as transições de estado.
- Valide as permissões.
- Valide a persistência.
- Valide os efeitos colaterais.
- Valide cancelamentos.
- Valide reversões.
- Valide situações de falha.
- Corrija problemas encontrados nos módulos dependentes.

## 17. Impactos em módulos dependentes

Corrija dependências comprovadas dentro do escopo autorizado, preservando consumidores; alterações materiais de produto exigem aprovação.

Não ignore um problema apenas porque ele está localizado em outro módulo.

Exemplo:

Se a tela de orçamento converte um orçamento em ordem de serviço, valide também:

- Dados do cliente.
- Dados do veículo.
- Serviços.
- Peças.
- Quantidades.
- Valores.
- Descontos.
- Status do orçamento.
- Criação da ordem de serviço.
- Prevenção de conversão duplicada.
- Estoque, conforme o momento correto da movimentação.
- Financeiro, conforme o momento correto do lançamento.
- Histórico.
- Auditoria.

Não antecipe movimentações financeiras ou de estoque indevidamente.

Respeite o momento operacional correto de cada regra.

O escopo deve incluir todas as dependências diretas e indiretas necessárias para completar as jornadas relacionadas, mas não deve se transformar em uma refatoração indiscriminada de todo o sistema.

## 18. Integridade transacional

Valide operações que envolvem múltiplas tabelas ou módulos.

Analise:

- Transações.
- Atomicidade.
- Rollback.
- Consistência.
- Concorrência.
- Idempotência.
- Operações duplicadas.
- Atualizações simultâneas.
- Interrupções durante o processamento.
- Falhas parciais.
- Registros órfãos.

Se uma operação falhar no meio do processamento, o sistema não poderá deixar informações inconsistentes.

Valide especialmente operações envolvendo estoque, financeiro, vendas, ordens de serviço e fiscal.

## 19. Validação do backend

Analise e corrija:

- Controllers.
- Services.
- Repositories.
- Entities.
- DTOs.
- Mapeamentos.
- Validações.
- Exceptions.
- Transações.
- Consultas.
- Contratos das APIs.
- Regras de negócio.
- Autorização.
- Tratamento de erros.
- Paginação.
- Ordenação.
- Filtros.
- Auditoria.

As regras críticas de negócio devem ser garantidas pelo backend.

Não confie exclusivamente nas validações do frontend.

Implemente testes unitários e de integração para regras relevantes.

## 20. Validação das APIs

Teste todos os endpoints relacionados direta ou indiretamente à tela.

Valide:

- Métodos HTTP.
- Payloads válidos.
- Payloads inválidos.
- Campos obrigatórios.
- Campos adicionais indevidos.
- Autenticação.
- Autorização.
- Identificadores inexistentes.
- Duplicidades.
- Paginação.
- Filtros.
- Ordenação.
- Respostas.
- Mensagens de erro.
- Códigos HTTP.
- Integridade dos dados.
- Isolamento multiempresa.

Teste situações em que o usuário tenta contornar as validações do frontend por meio de requisições diretas à API.

## 21. PostgreSQL e Flyway

Analise a estrutura de persistência relacionada à funcionalidade.

Valide:

- Tabelas.
- Colunas.
- Tipos de dados.
- Constraints.
- Chaves primárias.
- Chaves estrangeiras.
- Índices.
- Sequences.
- Relacionamentos.
- Valores padrão.
- Campos obrigatórios.
- Unicidade.
- Integridade referencial.
- Precisão monetária.
- Histórico.
- Auditoria.

Identifique inconsistências, estruturas duplicadas e dados sem relacionamento.

Quando necessário, crie migrations corretivas utilizando Flyway.

Mantenha a convenção existente de nomes de tabelas e colunas em português.

Não altere migrations históricas já aplicadas em ambientes compartilhados.

Não desative o Flyway.

Não utilize Hibernate para modificar automaticamente a estrutura do banco como solução paliativa.

Não execute operações destrutivas fora de uma base DEV descartável, explicitamente identificada e isolada. Não descarte dados DEV existentes sem autorização.

## 22. Arquitetura e qualidade de código

Preserve a arquitetura vigente da NERITECH AUTO.

- Angular e PrimeNG no SaaS.
- React nos demais frontends aplicáveis.
- Spring Boot.
- PostgreSQL.
- Flyway.
- Backend compartilhado.
- Arquitetura monolítica vigente.
- JasperReports para documentos e relatórios que exijam impressão ou exportação.

Analise:

- Responsabilidades dos componentes.
- Separação de camadas.
- Reutilização.
- Código duplicado.
- Complexidade.
- Dependências desnecessárias.
- Código morto.
- Nomenclatura.
- Tipagem.
- Manutenibilidade.
- Testabilidade.

Não introduza microserviços ou novas tecnologias sem necessidade e aprovação.

## 23. Segurança da informação

Valide a segurança da tela e dos fluxos relacionados.

Considere:

- Autenticação.
- Autorização.
- JWT.
- Expiração de sessão.
- Controle de acesso.
- SQL Injection.
- XSS.
- CSRF, quando aplicável.
- IDOR.
- Broken Access Control.
- Mass Assignment.
- Manipulação de parâmetros.
- Exposição de dados sensíveis.
- Uploads maliciosos.
- Acesso direto às rotas.
- Rate limiting, quando aplicável.
- Logs sensíveis.
- Validação de entradas.

Utilize os princípios de segurança do OWASP como referência.

Não desabilite mecanismos de segurança para facilitar testes.

## 24. Usuários, cargos e permissões

Teste a funcionalidade com diferentes perfis de acesso.

Considere:

- Administrador.
- Usuário autorizado.
- Usuário com acesso somente leitura.
- Usuário com permissões parciais.
- Usuário sem permissão.
- Usuário inativo.
- Usuário não autenticado.

Valide individualmente as permissões para:

- Visualizar.
- Cadastrar.
- Editar.
- Excluir.
- Inativar.
- Aprovar.
- Cancelar.
- Exportar.
- Imprimir.
- Executar ações específicas.

As permissões devem ser aplicadas no frontend e obrigatoriamente garantidas no backend.

Não utilize somente o administrador para homologar todos os cenários.

## 25. Isolamento multiempresa

A NERITECH AUTO é um SaaS multiempresa.

Crie pelo menos duas empresas fictícias independentes para validar o isolamento.

Teste:

- Usuário da empresa A.
- Usuário da empresa B.
- Registros da empresa A.
- Registros da empresa B.
- Pesquisas.
- Listagens.
- Filtros.
- Acesso por identificador.
- Alterações.
- Exclusões.
- Exportações.
- Relatórios.
- Requisições diretas às APIs.
- Manipulação do identificador da empresa.

Uma empresa não poderá visualizar, alterar, consultar ou excluir informações de outra empresa sem autorização legítima.

Valide também filiais e empresa principal, quando aplicável.

## 26. LGPD e auditoria

Analise o tratamento de dados pessoais.

Considere:

- Necessidade dos dados coletados.
- Exposição desnecessária.
- Dados sensíveis.
- Controle de acesso.
- Rastreabilidade.
- Exportação.
- Histórico.
- Logs.
- Anonimização, quando aplicável.
- Retenção legal.
- Exclusão quando permitida.
- Preservação de registros obrigatórios.

Valide a auditoria das operações relevantes:

- Usuário responsável.
- Empresa.
- Data e horário.
- Operação realizada.
- Registro afetado.
- Valores anteriores e posteriores, quando aplicável.

Não exponha senhas, tokens ou informações sensíveis nos registros de auditoria.

## 27. UX/UI e Design System

Valide integralmente a qualidade visual da tela.

Utilize os padrões existentes da NERITECH AUTO.

Verifique:

- Organização.
- Hierarquia visual.
- Alinhamento.
- Espaçamentos.
- Tipografia.
- Cores.
- Ícones.
- Cards.
- Bordas.
- Tabelas.
- Formulários.
- Botões.
- Drawers.
- Modais.
- Estados de interação.
- Consistência com outras telas.

A interface deve transmitir qualidade de um SaaS profissional moderno.

Não crie estilos isolados que contrariem o Design System.

Mantenha o tema claro vigente.

Não reintroduza PrimeIcons ou tema escuro caso tenham sido removidos do padrão oficial.

## 28. Tipografia e utilização de negrito

Valide a padronização tipográfica da tela.

Utilize como referência os padrões definidos para a NERITECH AUTO:

| Elemento | Tamanho | Peso |
|---|---:|---:|
| Título principal | 24 px | 600 |
| Título de seção | 20 px | 600 |
| Título de card | 16 px | 600 |
| Texto principal | 16 px | 400 |
| Menu lateral | 14 px | 500 |
| Campos | 14–16 px | 400 |
| Labels | 14 px | 500 |
| Tabelas | 14 px | Conforme hierarquia |

Valide especificamente:

- Excesso de negrito.
- Ausência de hierarquia.
- Títulos inconsistentes.
- Labels fora do padrão.
- Pesos tipográficos inadequados.
- Contraste.
- Legibilidade.

Reutilize os tokens existentes no Design System.

## 29. Formulários, modais e drawers

Valide:

- Ordem dos campos.
- Agrupamento.
- Obrigatoriedade.
- Mensagens de validação.
- Navegação por teclado.
- Foco inicial.
- Fechamento.
- Cancelamento.
- Salvamento.
- Alterações não salvas.
- Confirmações.
- Scroll interno.
- Posicionamento dos botões.
- Responsividade.
- Sobreposição.
- Acessibilidade.

Respeite os padrões vigentes de drawers com altura total, espaçamentos e ações de edição.

Não permita perda silenciosa de dados preenchidos.

Não utilize informações ainda não salvas como se estivessem persistidas.

## 30. Feedback e estados da interface

Valide todos os estados possíveis:

- Inicial.
- Carregando.
- Processando.
- Salvando.
- Sucesso.
- Erro.
- Vazio.
- Desabilitado.
- Sem permissão.
- Sem conexão.
- Sessão expirada.
- Serviço indisponível.
- Registro não encontrado.

Padronize:

- Toasts.
- Mensagens de erro.
- Confirmações.
- Alertas.
- Skeletons.
- Indicadores de processamento.
- Mensagens de validação.

Não apresente mensagens genéricas quando houver uma informação específica e segura que possa orientar o usuário.

## 31. Responsividade

Teste a tela em diferentes resoluções:

- 320 px.
- 375 px.
- 390 px.
- 768 px.
- 1024 px.
- 1280 px.
- 1440 px.
- 1920 px.

Valide:

- Layout.
- Menu lateral.
- Cards.
- Tabelas.
- Formulários.
- Campos.
- Botões.
- Modais.
- Drawers.
- Scroll.
- Textos.
- Sobreposição.
- Quebra de conteúdo.
- Elementos cortados.

Teste o comportamento em desktop, tablet e dispositivos móveis.

## 32. Acessibilidade

Utilize WCAG 2.2 nível AA como referência.

Valide:

- Navegação por teclado.
- Ordem de foco.
- Foco visível.
- Contraste.
- Labels acessíveis.
- ARIA, quando necessária.
- Semântica HTML.
- Leitores de tela, quando disponível.
- Mensagens de erro acessíveis.
- Modais.
- Drawers.
- Tabelas.
- Botões.
- Ícones.
- Zoom de 200%.
- Reflow.
- Tamanho das áreas interativas.

Utilize testes automatizados de acessibilidade quando compatíveis com a estrutura existente.

Registre as verificações que dependam de avaliação humana.

## 33. Performance

Analise o desempenho da tela e das operações relacionadas.

Valide:

- Tempo de carregamento.
- Tempo de resposta.
- Consultas ao banco.
- Consultas repetidas.
- Problemas N+1.
- Paginação.
- Carregamento desnecessário.
- Requisições duplicadas.
- Processamento de grandes volumes.
- Renderização.
- Uso de memória.
- Índices.
- Debounce nas pesquisas.
- Cancelamento de requisições obsoletas.

Crie massas de testes com diferentes volumes de registros.

Não introduza complexidade desnecessária para resolver problemas inexistentes.

Apresente medições reais quando realizar otimizações.

## 34. Integrações externas

Quando a tela possuir integrações externas, valide:

- Contratos.
- Autenticação.
- Disponibilidade.
- Timeouts.
- Retentativas.
- Duplicidades.
- Idempotência.
- Webhooks.
- Respostas inválidas.
- Tratamento de falhas.
- Reconciliação.
- Segurança.

Considere, quando aplicável:

- Stripe.
- FIPE.
- Serviços de veículos.
- CEP.
- E-mail.
- WhatsApp.
- Serviços fiscais.
- Serviços bancários.
- Armazenamento de arquivos.

Utilize sandboxes ou adaptadores de testes exclusivamente para integrações externas.

Não realize operações financeiras reais.

Não emita documentos fiscais reais.

Não envie mensagens reais.

Não declare uma integração externa homologada quando ela tiver sido testada somente por simulação.

Registre eventuais bloqueios de credenciais ou serviços.

## 35. Relatórios, impressão e exportação

Quando a tela possuir recursos de impressão ou exportação, valide:

- Geração.
- Conteúdo.
- Filtros.
- Identificação da empresa.
- Cabeçalho.
- Rodapé.
- Paginação.
- Valores.
- Totais.
- Formatação.
- Datas.
- Acentuação.
- Integridade dos arquivos.
- Permissões.
- Isolamento multiempresa.

Utilize JasperReports conforme o padrão da NERITECH AUTO.

Verifique se os documentos gerados correspondem aos dados reais persistidos no banco.

Não aprove arquivos vazios ou documentos com informações inconsistentes.

## 36. Playwright — autenticação e organização

Utilize a estrutura de testes existente:

`FrontEnd/tests`

Reutilize a conta QA provisionada no ambiente DEV atual, sem expor credenciais. Crie contas QA específicas pelos mecanismos existentes se necessário e autorizado.

Realize autenticação utilizando a tela real de login.

Utilize o estado autenticado, quando compatível, em:

`FrontEnd/playwright/.auth/session.json`

Organize os novos testes por módulo e funcionalidade.

Estrutura sugerida:

    FrontEnd/tests/
      setup/
      fixtures/
      helpers/
      pages/
      modulos/
        modulo-alvo/
          smoke.spec.ts
          crud.spec.ts
          campos.spec.ts
          regras-negocio.spec.ts
          permissoes.spec.ts
          integracoes.spec.ts
          fluxos-e2e.spec.ts
          multiempresa.spec.ts
          responsividade.spec.ts
          acessibilidade.spec.ts
          regressao.spec.ts

Adapte essa estrutura à organização existente.

Não duplique fixtures, helpers ou configurações.

Utilize seletores semânticos e identificadores estáveis.

Evite esperas fixas desnecessárias.

Garanta que todos os novos testes sejam identificados pela configuração do Playwright e possam ser executados também pelo Playwright UI Mode.

## 37. Seleção de testes automatizados

Selecione e execute somente categorias de teste aplicáveis ao risco, ao comportamento e às alterações do alvo:

1. Smoke tests.
2. Navegação.
3. CRUD.
4. Formulários.
5. Validações de campos.
6. Regras de negócio.
7. Integrações internas.
8. Integrações externas.
9. Autenticação.
10. Permissões.
11. Multiempresa.
12. Segurança.
13. Validação visual.
14. Responsividade.
15. Acessibilidade.
16. Performance.
17. Persistência.
18. Transações.
19. Concorrência.
20. Resiliência.
21. Regressão.
22. Fluxos completos E2E.

Utilize:

- Playwright para testes de interface e jornadas E2E.
- Testes unitários para regras isoladas.
- Testes de integração para backend e persistência.
- Testes de API para contratos e segurança.

Não tente substituir todas as categorias de teste exclusivamente pelo Playwright.

Não utilize mocks do backend ou do PostgreSQL nos testes principais de homologação.

## 38. Massa de dados e cenários negativos

Crie massas de testes exclusivamente fictícias.

Inclua, quando relevantes ao comportamento e risco do alvo:

- Registros válidos.
- Registros inválidos.
- Registros duplicados.
- Registros ativos.
- Registros inativos.
- Registros com dependências.
- Registros sem dependências.
- Dados históricos.
- Dados incompletos.
- Valores extremos.
- Grandes volumes.
- Empresas diferentes.
- Usuários diferentes.
- Permissões diferentes.

Simule falhas relevantes ao fluxo e ao risco; não execute todas as variantes por padrão:

- Backend indisponível.
- Sessão expirada.
- Requisição interrompida.
- Erro de validação.
- Timeout.
- Erro 403.
- Erro 404.
- Erro 500.
- Conflito de dados.
- Operação duplicada.
- Falha durante transação.
- Perda temporária de conexão.

Garanta que o sistema trate adequadamente cada situação.

Mantenha os testes independentes, repetíveis e com isolamento adequado das massas de dados.

## 39. Ciclo de correção e regressão

Para cada erro identificado, reutilize o cenário existente quando ele já reproduzir a falha; acrescente um teste somente se não houver reprodução adequada:

1. Registre o problema.
2. Identifique a causa raiz.
3. Avalie os impactos.
4. Implemente a correção.
5. Execute o teste direcionado e confirme o resultado.
6. Execute os testes relacionados ao código e aos controles afetados.
7. Registre a evidência e atualize o controle correspondente.

Execute a regressão completa quando uma alteração transversal ou risco de regressão a justificar e no marco final apropriado; não a repita depois de cada correção direcionada. Repita um teste apenas se o código relacionado, configuração, dados/fixtures, ambiente ou escopo tiver mudado, ou se a execução tiver sido instável. Ao reutilizar uma evidência anterior, registre o SHA/estado do código e as condições que justificam sua validade.

Limite a três tentativas consecutivas para resolver a mesma causa raiz. Se a terceira tentativa falhar, registre o resultado, classifique o controle como bloqueado, preserve o checkpoint e avance controles independentes. Não reduza critérios de aceitação para obter aprovação.

Não apenas corrija sintomas.

Não remova funcionalidades para evitar erros.

Não desabilite testes.

Não modifique expectativas de testes somente para obter aprovação artificial.

Não ignore erros encontrados em outros módulos quando esses erros impedirem a conclusão do fluxo relacionado à tela.

## 40. Evidências e relatórios

Gere evidências reais da homologação.

Utilize, quando disponível:

- Relatório HTML do Playwright.
- Relatório JUnit XML.
- Relatório JSON.
- Screenshots.
- Traces.
- Vídeos de falhas.
- Logs sanitizados.
- Resultados dos testes unitários.
- Resultados dos testes de integração.
- Resultados dos builds.
- Evidências de persistência.
- Evidências dos fluxos entre módulos.

Organize os artefatos em:

- `FrontEnd/playwright-report/`
- `FrontEnd/test-results/`

Garanta que os testes possam ser executados posteriormente com:

`npx playwright test`

`npx playwright test --ui`

`npx playwright show-report`

Disponibilize os comandos específicos para executar somente os testes da tela homologada.

Não versione sessões autenticadas, senhas, cookies ou tokens.

Registre como recuperar as evidências considerando as limitações do ambiente em uso. Publique somente evidências sanitizadas e leves permitidas pela política do repositório; mantenha artefatos grandes ou sensíveis fora do Git.

## 41. Critérios de homologação e checkpoint

Mantenha um checkpoint da execução para evitar perda de progresso.

Registre no próprio repositório:

- Funcionalidades analisadas.
- Funcionalidades implementadas.
- Regras de negócio adicionadas.
- Correções realizadas.
- Testes criados.
- Testes executados.
- Fluxos integrados.
- Dependências.
- Pendências.
- Bloqueios.
- Próximas etapas.

Considere a homologação técnica integral concluída somente quando:

- 100% dos recursos inventariados forem analisados.
- 100% dos requisitos aplicáveis forem implementados.
- 100% das regras de negócio identificadas e aprovadas forem atendidas.
- 100% dos casos de teste obrigatórios aplicáveis forem executados.
- Todos os testes obrigatórios forem aprovados.
- Todos os fluxos relacionados forem validados.
- Não existirem erros críticos ou impeditivos conhecidos.
- Não existirem inconsistências de dados.
- Não existirem vulnerabilidades críticas conhecidas no escopo.
- Não existirem falhas conhecidas de isolamento multiempresa.
- Não existirem botões sem funcionalidade não justificada.
- O frontend compilar corretamente.
- O backend compilar corretamente.
- As migrations forem executadas corretamente.
- As evidências estiverem disponíveis.

A cobertura de funcionalidades e regras aplicáveis deve ser demonstrada pela matriz de rastreabilidade, e não apenas por uma métrica de cobertura de código.

Não confunda 100% dos requisitos testados com garantia de inexistência absoluta de defeitos.

Caso existam bloqueios incontornáveis, classifique a tela como parcialmente homologada ou não homologada, indicando exatamente o que falta.

### Continuidade persistente e commits incrementais

Reutilize a matriz e o checkpoint existentes do alvo (por exemplo, em `qa-referencias/`); não crie uma trilha paralela se já existir uma estrutura oficial. Registre SHA base, alvo, ambiente, aplicabilidade das 42 seções com justificativas, IDs, objetivo individual, critério de aceitação verificável, resultado esperado, resultado/evidência observados, alterações, bloqueios e próximo passo. Use exclusivamente os status `PENDENTE`, `APROVADO`, `REPROVADO`, `BLOQUEADO` e `NÃO APLICÁVEL` (com justificativa). Calcule aprovação sobre o total aplicável; pendentes, reprovados e bloqueados permanecem no denominador. Informe separadamente execução, aprovação e exclusões justificadas; não confunda suíte aprovada com controle aprovado.

Trabalhe em lotes rastreáveis. Ao concluir cada lote estável e validado, atualize matriz e checkpoint e faça commit incremental dos arquivos próprios, sem mudanças alheias, credenciais ou artefatos sensíveis. Publique em `neritech/master` apenas quando autorizado e tecnicamente possível; registre SHA e estado remoto verificado.

Ao retomar, compare o checkout com o último checkpoint, priorize controles pendentes afetados pelo código e use testes direcionados. Avance nos controles independentes de qualquer bloqueio. Regressões completas ficam reservadas aos marcos de lote pertinentes e ao marco final. Se não houver controle executável, preserve um checkpoint verificável e classifique o resultado com precisão; pendência ou bloqueio nunca equivale a aprovação.

## 42. Relatório final, parecer técnico e commit

Ao concluir, apresente um relatório cobrindo os critérios aplicáveis ao alvo; marque itens fora do escopo como não aplicáveis com justificativa, sem executar trabalho externo apenas para preencher o relatório:

### Identificação

- Tela homologada.
- Rota.
- Módulo.
- Branch.
- Commit SHA.

### Funcionalidades

- Total de funcionalidades identificadas.
- Total de funcionalidades validadas.
- Total de funcionalidades implementadas.
- Total de funcionalidades corrigidas.
- Total de funcionalidades pendentes.

### Regras de negócio

- Regras existentes validadas.
- Regras corrigidas.
- Novas regras implementadas.
- Regras pendentes de decisão.

### Integrações

- Módulos relacionados.
- Telas relacionadas.
- Fluxos completos executados.
- Impactos identificados.
- Correções em módulos dependentes.

### Testes

- Total de testes criados.
- Total de testes executados.
- Total de testes aprovados.
- Total de testes reprovados.
- Total de testes ignorados.
- Total de testes bloqueados.
- Cobertura dos requisitos.
- Resultados do Playwright.
- Resultados do backend.
- Resultados de regressão.

### Qualidade

- Segurança.
- Multiempresa.
- LGPD.
- Acessibilidade.
- Responsividade.
- Performance.
- Design System.
- Integridade do banco.
- Auditoria.

### Alterações técnicas

- Arquivos criados.
- Arquivos modificados.
- Migrations criadas.
- APIs alteradas.
- Componentes alterados.
- Testes adicionados.
- Documentação atualizada.

### Parecer final

Classifique o resultado como:

- HOMOLOGADO.
- PARCIALMENTE HOMOLOGADO.
- NÃO HOMOLOGADO.

Apresente também o parecer:

- GO: tecnicamente apto para avançar para a homologação do ambiente HML.
- NO-GO: existem problemas impeditivos.

A aprovação no Codex Cloud não substitui a validação final do ambiente de homologação, das integrações reais e da infraestrutura de produção.

### Commit

Revise todas as alterações.

Garanta que nenhuma credencial ou dado sensível foi incluído.

Além dos commits incrementais exigidos na seção 41, realize o commit final se houver alterações restantes, utilizando uma mensagem descritiva:

`feat(modulo): implement and validate complete business rules and integrated workflows`

A branch base e de destino deverá ser:

`neritech/master`

Caso o Codex Cloud não permita push direto, disponibilize uma Pull Request direcionada para `neritech/master`.

Não realize force push.

Não faça merge automático de uma Pull Request sem autorização.

Não declare o commit ou push concluído se ele não tiver sido efetivamente realizado.
