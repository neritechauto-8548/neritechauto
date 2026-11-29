# Matriz de homologação de Cadastros

A matriz cobre os 70 cenários obrigatórios e os cinco cadastros identificados. Cada célula conta uma verificação individual. **A** corresponde a uma verificação aprovada. **P** corresponde a verificação pendente, parcial ou sem evidência específica. **—** corresponde a cenário não aplicável.

As subáreas pertencem ao drawer de Áreas e são gravadas com a versão do pai. As aplicações pertencem a um serviço. A aplicação é um vínculo com o catálogo de veículos. As duas listas filhas não têm busca, filtros, ordenação ou paginação independentes. Acessórios são consumidos pela conferência do veículo e armazenados no veículo como texto, de modo que o histórico independa do catálogo.

| ID | Cenário | Áreas | Subáreas | Serviços | Aplicações | Acessórios | Evidência ou pendência |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CAD-001 | Acesso autorizado | A | A | A | A | A | Login real na interface e credenciais dos dois tenants na integração. |
| CAD-002 | Acesso sem permissão | A | P | A | P | P | Perfil de consulta sem a permissão de área ou de catálogo, verificado no servidor. |
| CAD-003 | Navegação entre abas | A | A | A | A | A | As três abas principais e Aplicações foram abertas pelo Chromium. |
| CAD-004 | Carregamento da listagem | A | A | A | A | A | Listagens e detalhes carregados pelo navegador ou pelo servidor. |
| CAD-005 | Cadastro válido | A | A | A | A | A | Persistência real em PostgreSQL. |
| CAD-006 | Campos obrigatórios | A | A | A | A | A | Contrato HTTP recusou área, subárea, serviço e aplicação com campos obrigatórios ausentes. Unitário verifica descrição do acessório. |
| CAD-007 | Campos opcionais | A | A | A | — | A | Cadastro sem subárea, código, observação ou comentário, conforme o formulário. Aplicação exige a montadora, o modelo e o tempo. |
| CAD-008 | Limites de caracteres | A | A | A | A | A | Contratos verificaram tamanho da descrição, código, comentário e escala do tempo da aplicação. |
| CAD-009 | Máscaras e formatação | — | — | A | A | — | Preço em reais na interface e duração decimal da aplicação. |
| CAD-010 | Valores inválidos | A | A | A | A | A | Contrato HTTP recusou descrição, valores comerciais, duração e referência de modelo inválidos. |
| CAD-011 | Caracteres especiais legítimos | A | A | A | — | A | Acentos e apóstrofos preservados em área, subárea, serviço e acessório. Aplicações usam referências. |
| CAD-012 | Espaços desnecessários | A | A | A | — | A | Descrições e unidade normalizadas no banco e nas releituras. |
| CAD-013 | Cadastro duplicado | A | A | A | A | A | Repetições recusadas, incluindo o segundo vínculo do mesmo modelo. |
| CAD-014 | Duplicidade com maiúsculas e minúsculas | A | A | A | — | A | Áreas, subáreas, serviços e acessórios recusaram duplicidade por variação de caixa. |
| CAD-015 | Edição válida | A | A | A | A | A | Edição da subárea no drawer e dos demais registros na API ou no navegador. |
| CAD-016 | Edição com dados inválidos | A | P | A | A | A | API recusou edição inválida de área, serviço, aplicação e acessório. Falta campo inválido em edição de subárea. |
| CAD-017 | Cancelamento do cadastro | P | P | P | P | P | Falta repetir com dados alterados e verificar a ausência de gravação. |
| CAD-018 | Cancelamento da edição | P | P | P | P | A | Escape preservou os dados do acessório ao reabrir o drawer. |
| CAD-019 | Exclusão permitida | A | A | A | A | A | Subárea é removida logicamente. Os outros cadastros foram excluídos em cenário aplicável. |
| CAD-020 | Exclusão de registro vinculado | A | A | P | — | — | Áreas vinculadas foram protegidas e subárea de histórico teve remoção lógica. Aplicação e acessório carecem de dependência referencial de histórico. |
| CAD-021 | Cancelamento da exclusão | A | P | P | P | P | Cancelamento na confirmação de exclusão de área. |
| CAD-022 | Ativação | A | A | A | — | A | Área, subárea, serviço e acessório tiveram mudança para ativo. Aplicação não tem estado ativo. |
| CAD-023 | Inativação | A | A | A | — | A | API confirmou estado inativo em área, subárea, serviço e acessório. |
| CAD-024 | Reativação | A | A | A | — | A | A reativação foi comprovada no contrato com leitura após a gravação. |
| CAD-025 | Pesquisa por descrição | A | — | A | — | A | Área, serviço e acessório têm pesquisa própria. Subárea e aplicação são listas no registro pai. |
| CAD-026 | Pesquisa por código | — | — | A | — | — | Serviços consultados pelo código tempário. Os outros formulários não expõem pesquisa por código. |
| CAD-027 | Filtros individuais | A | — | A | — | A | Situação padrão em áreas, código e área em serviços, checklist em acessórios. Listas filhas não têm filtros independentes. |
| CAD-028 | Combinação de filtros | A | — | A | — | A | Consulta por descrição e situação em áreas, por código e área em serviços e por descrição e checklist em acessórios. |
| CAD-029 | Limpeza de filtros | P | — | A | — | A | O Chromium usou Resetar em Serviços e Acessórios e verificou a limpeza da pesquisa. Listas filhas não têm filtros independentes. |
| CAD-030 | Ordenação | A | — | A | — | A | Consulta ordenada real, planos PostgreSQL e segunda página de acessórios. |
| CAD-031 | Paginação | A | — | A | — | A | Paginação no Chromium e amostra por área, serviço e acessório no PostgreSQL. |
| CAD-032 | Estado vazio | P | P | P | A | A | Aplicação sem vínculo devolveu lista vazia. Acessório vazio após exclusão e pesquisa. |
| CAD-033 | Estado de carregamento | P | P | P | P | A | Captura de acessórios registrou carregamento. O Chromium também aguardou a tabela renderizar. |
| CAD-034 | Estado de erro | P | P | P | P | A | Interrupção controlada da consulta de acessórios e recuperação no botão de repetir. |
| CAD-035 | Persistência após recarregar | A | A | A | A | A | Área e subárea confirmadas por recarga. Serviços, aplicações e acessórios foram consultados depois da gravação. |
| CAD-036 | Atualização da listagem após cadastro | A | A | A | A | A | Os registros novos foram localizados em listas ou campos filhos. |
| CAD-037 | Atualização da listagem após edição | A | A | A | A | A | Edições verificadas por releitura ou atualização da listagem. |
| CAD-038 | Atualização da listagem após exclusão | A | P | P | A | A | Aplicação e acessório removidos da lista no Chromium. Área removida e verificada no PostgreSQL. |
| CAD-039 | Relacionamentos válidos | A | A | A | A | A | Área e subárea em serviço, modelo em aplicação e acessórios ativos no checklist via API. |
| CAD-040 | Relacionamentos inválidos | A | A | A | A | — | Servidor recusou área, subárea, vínculos de serviço e combinação inválida de modelo. Acessórios não têm seleção de referência. |
| CAD-041 | Relacionamento com registro inativo | A | A | A | A | A | Área, subárea, serviço inativo e acessório inativo foram exercitados em gravações novas ou no checklist. |
| CAD-042 | Preservação de históricos | A | A | A | A | A | Área e subárea inativas preservaram o serviço anterior. O tempo do modelo ficou gravado na OS, e o checklist manteve o texto anterior do veículo. |
| CAD-043 | Consulta indevida entre empresas | A | A | A | A | A | Contratos recusaram leituras de outra oficina na entidade ou no cadastro pai. |
| CAD-044 | Edição indevida entre empresas | A | A | A | A | A | Contratos recusaram alteração de registros da outra oficina, inclusive subárea no corpo da área. |
| CAD-045 | Exclusão indevida entre empresas | A | P | A | A | A | Leitura não deu acesso à remoção de área, serviço, aplicação ou acessório. Falta testar tentativa de remoção lógica de subárea por outra oficina. |
| CAD-046 | Vinculação indevida entre empresas | — | A | A | A | — | Contrato recusou subárea/área de outra oficina no serviço e modelo externo na aplicação. Área e acessório não selecionam outro catálogo. |
| CAD-047 | Validação de identificadores | A | A | A | A | A | Identidade do registro e relacionamento testados na camada de contrato. |
| CAD-048 | Validação do identificador da empresa | P | P | A | P | P | Lote rejeitou a outra oficina e manteve o preço anterior. |
| CAD-049 | Acesso direto aos endpoints protegidos | A | A | A | A | A | HTTP exigiu autenticação diretamente na área, serviço, aplicação e acessório. Subárea pertence ao endpoint de área. |
| CAD-050 | Cadastro simultâneo | A | A | A | A | A | Duas escritas simultâneas resultaram em um sucesso por cadastro. Subáreas usam a versão da área. |
| CAD-051 | Duplo clique no botão Salvar | P | P | P | P | P | Bloqueios implementados. Falta medição de dupla interação e chamada única em cada formulário. |
| CAD-052 | Conflito de atualização | A | A | A | A | A | Área e subárea mantiveram a versão esperada em gravação recusada. Serviços, aplicações e acessórios rejeitaram versões obsoletas. |
| CAD-053 | Sessão expirada | P | P | P | P | P | JWT em testes unitários. Falta expirar a sessão a partir de cada fluxo da tela. |
| CAD-054 | Indisponibilidade do backend | P | P | P | P | A | Transporte interrompido para o fluxo de acessórios, com erro e opção de recuperação. |
| CAD-055 | Falha de persistência | A | A | P | P | P | Subárea duplicada e referência recusada não deixaram área incompleta ou versão avançada. |
| CAD-056 | Responsividade em 320 px | A | A | A | A | A | Páginas principais, drawer e detalhes filhos capturados em viewport de 320 px. |
| CAD-057 | Responsividade em 768 px | A | A | A | A | A | Páginas principais, drawer e detalhes filhos capturados em viewport de 768 px. |
| CAD-058 | Responsividade em 1440 px | A | A | A | A | A | Capturas em desktop das listagens, formulário e aplicação. |
| CAD-059 | Modo negrito habilitado | A | A | A | A | A | Playwright confirmou a classe global e abriu a renderização dos cinco cadastros com negrito. |
| CAD-060 | Modo negrito desabilitado | A | A | A | A | A | Formulários conferidos sem negrito em desktop. Acessórios teve peso medido antes e depois. |
| CAD-061 | Persistência do modo negrito | A | A | A | A | A | Preferência sobreviveu à recarga. Os formulários filhos acompanharam a classe global no Chromium. |
| CAD-062 | Navegação por teclado | A | A | A | A | A | Enter abriu registros e o detalhe, Tab chegou à situação da subárea, e Escape devolveu o foco aos botões dos drawers. |
| CAD-063 | Zoom de 200% | A | A | A | A | A | O Chromium confirmou zoom nativo de 200% nas três abas, nos drawers de área e acessório e no detalhe de Aplicações. |
| CAD-064 | Auditoria das operações | P | P | A | P | A | Serviço com auditoria no banco e remoção de acessório verificada em teste. Falta cobrir os demais cadastros. |
| CAD-065 | Desempenho da listagem | A | — | A | — | A | PostgreSQL recebeu amostras de 0–1 e 1.500–1.501 registros por catálogo. Falta perfil de memória no navegador. |
| CAD-066 | Desempenho da pesquisa | A | — | A | — | A | Planos com busca literal e segunda página. De 2,450 a 48,297 ms de execução no volume maior. |
| CAD-067 | Integridade referencial | A | A | A | A | — | FKs da V16 e dependências exercitadas pela integração. Acessório isolado no catálogo da empresa. |
| CAD-068 | Proteção dos cadastros globais | — | — | — | A | — | A plataforma expõe montadoras globais para leitura. A aplicação aceita apenas modelos elegíveis. |
| CAD-069 | Utilização dos cadastros nos módulos relacionados | A | A | A | A | A | Área e subárea usadas em serviços. Serviço e aplicação usados em OS. Acessório ativo aplicado no formulário de veículo. |
| CAD-070 | Testes de regressão | A | A | A | A | A | Maven verde para Áreas, Cadastros e OS. Ver status separado da navegação lateral no relatório. |

## Operações transversais

| Verificação | Resultado | Evidência |
| --- | --- | --- |
| CAD-071 · Exportação de áreas | Aprovado | O Chromium baixou o CSV com filtro ativo depois de cancelar a exclusão. |
| CAD-072 · Exportação de serviços | Aprovado | O Chromium baixou o CSV e verificou o conteúdo correspondente ao filtro. |
| CAD-073 · Importação e classificação | Aprovado | O Chromium validou e confirmou o CSV. A integração verificou a subárea persistida. |
| CAD-074 · Importação opcional de valores | Aprovado | O Chromium confirmou o arquivo de preços. A integração verificou o preço gravado. |
| CAD-075 · Lote por empresa e área | Aprovado | O contrato cobriu as três modalidades por área. A integração recusou outra empresa e o Chromium confirmou o novo preço. |
| CAD-076 · Atalhos e preferências de colunas | Aprovado | O Chromium reordenou via teclado, confirmou após recarga e restaurou a ordem padrão. |
| CAD-077 · Checklist no veículo | Aprovado | Havia isolamento na API. O Chromium aplicou o acessório com comentário e preservou o texto anterior do veículo. |
| CAD-078 · Tempo do modelo em ordem de serviço | Aprovado | O item da OS persistiu 135 minutos a partir de 2,25 h na aplicação por modelo. |
| CAD-079 · Exportação de várias páginas | Pendente | Falta verificar o conteúdo de um único CSV com mais de 100 resultados do mesmo filtro. |

## Totais

253 de 310 verificações aplicáveis aprovadas (81,6% de cobertura comprovada). 57 verificações pendentes e 40 não aplicáveis. Operações transversais são contabilizadas à parte.
