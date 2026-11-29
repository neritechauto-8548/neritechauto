# Matriz de aceite da Gestão de Veículos

Os critérios aprovados entram no percentual com peso igual. Os critérios parciais indicam que parte do escopo foi entregue e verificada. Os pendentes exigem execução ou uma dependência externa.

**12 de 27 aprovados (44,4%)**, 12 parciais e 3 pendentes.

| Critério do roteiro | Estado | Evidência ou impedimento |
| --- | --- | --- |
| Remover Fraga da gestão de veículos | Aprovado | Código do módulo sem chamadas ou dependências da Fraga. Consultas de placa e chassi usam a base interna. Fluxo manual exercitado em Chromium. |
| Cadastro | Parcial | Cadastro manual persistido e reaberto em Chromium. Variações de cadastro pelo catálogo e em outros módulos ainda precisam de validação ponta a ponta. |
| Edição | Aprovado | Chromium reabriu o cadastro manual e persistiu a edição da versão. PostgreSQL confirmou troca de proprietário e versão do registro. Teste unitário bloqueou edição com versão desatualizada. |
| Pesquisa | Aprovado | Testes do Angular cobrem os campos pesquisáveis. Testes com PostgreSQL e Chromium confirmaram consulta pela API e retorno do veículo cadastrado. |
| Filtros | Parcial | Combinação de cliente, placa e marca comprovada no PostgreSQL. O filtro por situação pela interface e as demais combinações ainda precisam de verificação. |
| Paginação | Aprovado | Duas páginas consecutivas e ordenadas verificadas com PostgreSQL. Angular ligado à resposta paginada e aos controles de página. |
| Persistência | Aprovado | Migração V372 aplicada no PostgreSQL 16. Colunas, consultas, histórico e auditoria verificados por SQL em testes. Cadastro recarregado no navegador. |
| Regras de negócio | Parcial | Validação de identificadores, duplicidade, versão, transferência e correção de quilometragem implementadas. Cadastro sem placa e controles adicionais de RENAVAM pendentes. |
| Catálogo automotivo | Parcial | Marcas, modelos e anos locais reutilizados. Versão manual persistida. Gerações, cobertura da frota e dados técnicos externos pendentes. |
| Nova API efetivamente integrada | Pendente | Depende de autorização comercial para persistência e credenciais de um fornecedor. |
| Carga inicial externa | Pendente | Nenhum registro externo importado. A política de licença precisa permitir a carga. |
| Imagens de referência compatíveis | Pendente | Nenhuma fotografia licenciada e vinculada a geração, ano e versão. A interface exibe foto da oficina ou placeholder neutro. |
| Cadastro manual sem API externa | Aprovado | Marca, modelo e versão informados e persistidos sem chamada ao fornecedor. Fluxo exercitado no Chromium e com PostgreSQL. |
| Histórico funcional | Parcial | Histórico de proprietário e quilometragem armazenado e consultado. Linha do tempo completa dos módulos dependentes ainda pendente. |
| Transferência de propriedade | Aprovado | PostgreSQL confirmou o novo proprietário e preservou o identificador do proprietário anterior no histórico. |
| Exclusão e inativação | Parcial | Exclusão livre e auditoria confirmadas no PostgreSQL e exclusão confirmada em Chromium. Bloqueio de veículo com histórico testado. Inativação pela interface e cada tipo de vínculo ainda precisam de teste. |
| Permissões | Parcial | Permissões de alteração e remoção reaproveitadas. A matriz completa de papéis com autenticação real ainda precisa de verificação. |
| Isolamento multiempresa | Parcial | Testes de serviço negam leitura, escrita e exclusão fora da empresa. PostgreSQL confirmou pesquisa e leitura isoladas entre duas empresas. Falta a matriz de acesso autenticado a todos os endpoints e históricos. |
| Modo negrito | Aprovado | Chromium ativou a preferência pelo menu e confirmou peso 550 no campo de pesquisa da listagem e no campo Marca do drawer. |
| Responsividade | Parcial | Botão Salvar dentro da largura do drawer em 320, 768 e 1440 px no Chromium. Zoom de navegador de 200% e WCAG 2.2 AA ainda pendentes. |
| Testes unitários | Aprovado | 22 testes focalizados de backend e 17 testes Angular passaram. |
| Testes de integração | Aprovado | Três testes de integração com PostgreSQL real passaram. |
| Testes E2E | Parcial | Teste autenticado de cadastro, pesquisa, edição e exclusão passou no Chromium. Restante da matriz E2E do roteiro pendente. |
| Build frontend | Aprovado | Build Angular de desenvolvimento compilado com o módulo atualizado. |
| Build backend | Aprovado | Código compilado pelo Maven e suíte focalizada executada com `BUILD SUCCESS`. |
| Funcionalidades dependentes | Parcial | Contratos legados foram mantidos. Falta regressão ponta a ponta de agenda, check-in, ordens de serviço, clientes e CRM. |
| Erros críticos conhecidos | Parcial | A credencial foi retirada do código ativo. A revogação no provedor e a revisão do histórico ainda estão pendentes. |
