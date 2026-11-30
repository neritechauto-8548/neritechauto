# Gerenciar clientes no PostgreSQL temporário

Execução de 30/11/2026 no Codex Cloud, em `neritech/master`, a partir de `488691eef84418b4385fb0f38b3ed257af4cdcc3`.

O PostgreSQL 16.16 foi provisionado em loopback para o profile `test`. Flyway aplicou 29 migrations até V384. Angular e Spring Boot usaram a aplicação e a autenticação reais com empresas e usuários fictícios. O roteiro de 42 seções fornecido na retomada está mapeado no checkpoint abaixo.

## Regras e correções

- Campos opcionais de identificação, endereço fiscal cadastral e contatos gerais passaram a respeitar os limites da tabela `cliente` na API. Limite de crédito respeita a escala da coluna, e data de nascimento admite datas até o dia corrente.
- Ao editar ou promover um contato principal, o serviço desmarca os demais antes de gravar a mudança. O endereço em edição fica fora da desmarcação coletiva. A restrição de unicidade de contato e o escopo por empresa continuam ativos.
- Cadastro, consulta, edição, exclusão, contatos, endereços e documentos aceitam as permissões correspondentes do catálogo de grupos. A interface reconhece os nomes atuais sem atribuir poderes gerais de administração a quem consulta clientes.
- O backend serializa a verificação de duplicidade de CPF e CNPJ por empresa e documento normalizado, dentro da transação de escrita. Duas transações concorrentes com o mesmo CPF persistiram um cliente e devolveram um conflito.
- O seletor de identificação manual de veículo foi restaurado. Os dois modelos Jasper de clientes foram corrigidos para gerar PDFs com e sem dados, e o PDF de OS sem itens passou a identificar a oficina.
- A fixture de orçamento cria assinatura ativa para exercitar o contrato real de escrita. O inicializador de testes cria o diretório privado antes de gravar a configuração Maven.

## Matriz de rastreabilidade

| Área | Ponto técnico e casos | Evidência ou lacuna |
| --- | --- | --- |
| Rotas e navegação | `cliente.routes.ts`, listagem, cadastro, edição, histórico, solicitações, indicadores e CRM | Playwright cobre login, listagem, navegação até edição e histórico de veículos. Ver relatório da execução. |
| Listagem e busca | `ClienteController`, `ClienteSpecification`, pesquisa por nome, razão social, nome fantasia, documento, contato, placa, sexo, tipo, situação e período, ordenação e paginação | Integração PostgreSQL cobre documento, razão social, contato, paginação e escopo. Playwright cobre pesquisa, filtro por nome fantasia e consulta paginada por situação. Faltam combinações completas, limites de página, placa, sexo e período. |
| Controles da listagem | Atualizar, novo cliente, filtro avançado, configurações e visibilidade de colunas, menu de ações, categorias, estado vazio, carregamento e falhas parciais | CRUD, filtros e estado vazio têm cenários de navegador. A matriz anterior descreve os casos unitários de hidratação. Preferências de colunas, falha de rede e classificação por categoria ainda exigem rodada integrada. |
| Campos PF/PJ | Tipo, nome, razão social, nome fantasia, CPF, CNPJ, inscrições, RG, nascimento, sexo, origem e situação | Integração cobre CPF/CNPJ, máscara, documento opcional e duplicidade no tenant. O cenário de API no Playwright cobre nome em branco e nascimento futuro. Limites completos e combinações de PF/PJ ainda pendentes. |
| Campos complementares | E-mails, observações, documentos estrangeiros, país, estado civil, profissão, apólice, categoria, isenção, site, origem comercial, crédito, descontos, classificações, alertas LGPD, retenções e flags PJ | Validação de categoria, e-mail e escala do crédito exercitada no cenário de API. Faltam casos individuais de persistência e recuperação dos campos restantes. |
| CRUD e situação | POST, GET, PUT, PATCH de categoria, DELETE, confirmação, cancelamento, filtro por situação | CRUD PF tem cenário de navegador. Inativação e reativação exercitadas via API na suíte Chromium. O tratamento de vínculos é coberto por `ExclusaoClienteServiceTest`; faltam exclusão concorrente e matriz completa de históricos. |
| Contatos | `ContatoClienteController`, DTO, mapper, serviço e repositório, tipos, principal e edição | Reteste PostgreSQL cobre promoção e persistência de principal, e vínculo por empresa. Playwright cobre contato PJ. Telefones, WhatsApp, formatos, limites e mensagens ainda precisam de casos completos. |
| Endereços | `EnderecoClienteController`, DTO, CEP, UF, principal, entrega e vínculos | Reteste PostgreSQL cobre persistência de endereço principal após edição. Faltam CEP/UF ponta a ponta, consulta externa, limites e troca de principal na interface. |
| Documentos | `DocumentoClienteController`, listagem, upload, download e exclusão, escopo do cliente | `DocumentoClienteServiceTest` aprovado. Faltam ciclo real na interface, autorização HTTP de download e limites com arquivos reais de teste. |
| Veículos | Cadastro manual, vínculo, pesquisa, edição, histórico, troca de proprietário e serviços | Playwright tem casos de vínculo com PJ e CRUD manual de veículo. Troca de propriedade, condutores e histórico de serviços não foram homologados. |
| Atendimento e oficina | Agenda, solicitações, recepção, check-in/checkout, pátio, inspeções, diagnóstico, orçamento e OS | Contrato HTTP de orçamento retestado em PostgreSQL. O reteste da ordem de serviço aprovou o PDF sem itens com identificação da empresa e a consulta posterior. Faltam jornadas completas do atendimento até a entrega. |
| CRM | Oportunidades, campanhas, questionários e e-mails | Suíte ampla registrou falhas em comunicação, respostas de pesquisa e duplicação de questionário. Falta jornada de CRM com cliente cadastrado e verificação de entrega. |
| Vendas, financeiro e fiscal | PDV, pedidos, contas a receber, pagamentos, destinatário e preservação de históricos | Pendentes jornadas que partam do cliente cadastrado e verifiquem registros operacionais, financeiros e fiscais. |
| Portal do Cliente | Login e autorização do portal, veículos, orçamentos e ordens | Pendente ponta a ponta com usuário de portal. |
| Relatórios | Listagens de cliente, sem movimentação, indicadores, exportação e impressão | Listagem JSON e PDF e relatório sem movimentação foram exercitados nas duas empresas, com isolamento e negativa para operador sem acesso ao relatório. Pendentes exportação e impressão pela interface e demais formatos. |
| Autorização e isolamento | JWT, três perfis, duas empresas, consulta/alteração/exclusão por identificador | Ver evidência `permissoes-api.txt` para a sessão local. A integração PostgreSQL cobre CPF repetido entre tenants e visibilidade de registros. |
| Integridade e privacidade | Constraints, FKs, auditoria, LGPD, transações e concorrência | Duplicidade sequencial e concorrente de CPF e unicidade de contato verificadas. Pendentes concorrência de outras ações, preservação completa de histórico, auditoria e avaliação defensiva das entradas. |
| UX e acessibilidade | Tema claro, tema escuro, formulário, toast, confirmação, larguras 320/768/1440, teclado e zoom de 200% | Cenários de navegador e screenshots cobrem tema, overlay e três larguras conforme o relatório. Auditoria WCAG 2.2 AA, tipografia completa, teclado sistemático e zoom real de 200% pendentes. |
| Integrações externas | Supabase, Stripe, e-mail, serviços de CEP e catálogo | Validação isolada sem chamadas externas com credenciais reais. Assinatura ativa criada como fixture de banco. Homologação externa pendente no DEV compartilhado. |

## Resultado

**Parcialmente homologado. NO-GO para HML.** As jornadas de ponta a ponta, a regressão ampla, a acessibilidade completa, a concorrência nas demais operações e as integrações externas permanecem pendentes. Os relatórios da execução distinguem os casos executados dos casos restantes. Os artefatos do navegador e os relatórios locais de teste ficam fora do versionamento.

## Checkpoint das 42 seções

A especificação de 42 seções foi fornecida para a retomada. A matriz acima associa funcionalidades a testes. Esta tabela registra o andamento por seção do roteiro, sem inferir aprovação dos casos pendentes.

| Seção | Estado e evidência |
| --- | --- |
| 01 Identificação | Gerenciar clientes em Codex Cloud, na branch indicada. |
| 02 Perfil profissional | Decisões técnicas registradas nesta matriz; regras comerciais, fiscais e jurídicas em aberto. |
| 03 Diretrizes | Código local, aplicações reais e dados sintéticos. |
| 04 Inicialização | PostgreSQL 16, Flyway V384, Spring profile test, Angular e Chromium. Quatro logins reais em duas empresas. |
| 05 Engenharia reversa | Foram mapeados frontend, controladores, DTOs, repositórios e dependências. Falta inventário exaustivo dos módulos adjacentes. |
| 06 Inventário | Grupos de recursos registrados na matriz. Falta contagem por interação e estado. |
| 07 Rastreabilidade | Funcionalidades e evidências mapeadas no documento. Cobertura integral pendente. |
| 08 Regras de oficina | PF/PJ e vínculo veicular exercitados. Políticas de frota e condutores pendentes. |
| 09 Campos | Backend rejeitou entradas inválidas de nome, e-mail, categoria, crédito e nascimento. Falta validação individual de todos os opcionais. |
| 10 Máscaras | Integração validou normalização de documentos e rejeição de CPF inválido. Cobertura de formatos e máscaras restantes pendente. |
| 11 CRUD | Chromium cumpriu cadastro PF, leitura, edição, confirmação e exclusão. Controle de vínculos tem testes backend; conservação de todos os históricos pendente. |
| 12 Ações | Novo, cancelar exclusão, excluir, editar, consultar e filtro exercitados. Restam ações de colunas, categorias e exportações na interface. |
| 13 Pesquisa e tabelas | Navegador e integração exercitaram pesquisa, filtros e paginação. Faltam limites e combinações completas. |
| 14 Ciclo de vida | Inativação e reativação conferidas por API autenticada, incluindo consulta posterior. |
| 15 Módulos | Vínculo com veículo, orçamento, ordem de serviço e relatório exercitados. Demais cadeias pendentes. |
| 16 Jornadas | Jornadas completas entre atendimento, estoque, venda, financeiro e fiscal ainda pendentes. |
| 17 Dependências | Seletor de identificação manual de veículo restaurado. Fixture de orçamento e PDF sem itens ajustados. |
| 18 Transações | Promoção de principal validada em PostgreSQL. Colisão de documento tem teste concorrente dedicado. Transações entre módulos ainda pendentes. |
| 19 Backend | Suítes direcionadas com PostgreSQL e testes unitários. A regressão ampla ainda tem falhas. |
| 20 APIs | Contratos, validação, perfis, persistência e códigos de resposta verificados em cenários selecionados. |
| 21 PostgreSQL | 29 migrations até V384 no banco de testes. Nenhuma migration nova. |
| 22 Arquitetura | Reutilizados DTO, serviços, migrations, controles e fluxos existentes. |
| 23 Segurança | Autenticação, autorização e isolamento verificados. Expiração, uploads, OWASP e rate limiting ainda pendentes. |
| 24 Perfis | Admin, operador de leitura e usuário sem acesso em testes reais. Faltam usuário inativo e matriz completa de operações. |
| 25 Multiempresa | Dois admins, escopo por ID, duplicidade entre oficinas e relatório por tenant. Filiais pendentes. |
| 26 LGPD e auditoria | Evidências com dados sintéticos. Política de retenção e auditoria exaustiva pendentes. |
| 27 Design System | Tema e padrão de overlay exercitados. Auditoria visual completa pendente. |
| 28 Tipografia | Caso de peso 550 em negrito no Chromium. Faltam outros elementos e temas. |
| 29 Formulários e drawers | Teclado na abertura, formulário de cliente, contato, veículos e confirmação exercitados. |
| 30 Feedback | Mensagem de CPF inválido, toast sobre cadastro e estado vazio exercitados. Falhas de rede e retry ainda pendentes. |
| 31 Responsividade | Capturas em 320, 768 e 1440 px. Zoom real de 200% pendente. |
| 32 Acessibilidade | Abertura de cadastro via Enter. WCAG 2.2 AA completa, leitura assistiva e ciclo de foco pendentes. |
| 33 Performance | Sem carga representativa nem metas de latência validadas. |
| 34 Integrações externas | Credenciais e serviços externos fora da execução. Assinatura ativa fictícia para permitir escrita. |
| 35 Relatórios | Relatório de clientes via API e PDF de ordem de serviço sem itens exercitados. Exportação na interface e demais formatos pendentes. |
| 36 Playwright | Chromium e autenticação real. Testes oficiais em `FrontEnd/tests/04-clientes`. |
| 37 Cobertura | Testes direcionados e regressão ampla executados. Cobertura integral dos requisitos ainda pendente. |
| 38 Massa | Duas empresas e quatro usuários fictícios. Cenários negativos de validação e autorização exercitados. |
| 39 Ciclo | Falhas reproduzidas e retestadas em permissões, anexos cadastrais principais, veículo, orçamento e PDF. |
| 40 Evidências | Relatórios HTML/JSON/XML, capturas, traces locais e evidências textuais das APIs. |
| 41 Homologação | Parcial. Permanecem jornadas e critérios obrigatórios sem evidência. |
| 42 Entrega | Checkpoint e matriz versionáveis. As evidências e sessões ficam fora do Git. |

### Reproduzir a suíte de navegador

Em `FrontEnd/`, configure os endereços da execução e as credenciais de QA autorizadas nos nomes já usados pelo projeto. Execute:

```bash
npx playwright test --project=dev-admin-chromium tests/04-clientes
npx playwright show-report
```

A execução do Cloud utilizou Chromium do sistema. O CDN do FFmpeg do Playwright recusou o download, então a configuração local da rodada suprimiu apenas a gravação de vídeo. Screenshots, traces e relatórios foram gerados. A execução completa de 6 casos passou após um teste de tema anterior ter falhado intermitentemente na navegação. O reteste preservou as asserções.

### Resultado da rodada final

| Execução | Resultado |
| --- | --- |
| Chromium, suite completa `tests/04-clientes` | 6 aprovados, incluindo login real, CRUD PF, PJ e veículo, situação por API, tema e CRUD de veículo. |
| Angular direcionado | 16 aprovados, incluindo listagem e equivalência de permissões para consulta. |
| Backend direcionado | 26 aprovados, incluindo concorrência de CPF no PostgreSQL, cliente, orçamento e OS. |
| Jasper clientes | 2 aprovados, com dados e sem resultados em cada modelo. |
| Regressão ampla backend | 462 casos, 421 aprovados, 21 falhas, 18 erros e 2 ignorados. Os testes direcionados passaram também nesta execução. Sobraram falhas de fixtures e contratos em empresa/assinatura, segurança de usuários, comunicação, seguradora e produto, entre outros. |
| APIs e PostgreSQL | Isolamento confirmado para consulta, edição, exclusão, relatórios JSON e PDF, inclusive sem movimentação. A persistência de vínculos foi confirmada antes da limpeza das massas sintéticas. |

As evidências exportadas estão na pasta compartilhada `/workspace/shared/gerenciar-clientes` da execução. O pacote inclui HTML, JSON, XML, screenshots e traces de Playwright. A senha de QA e JWTs foram redigidos na cópia compartilhada. Os arquivos de sessão ficaram fora da entrega e do Git.

## Continuidade a partir de 0db96627

A retomada usou o mesmo ambiente descartável no Codex Cloud. O Flyway aplicou a V385 para proteger `ordens_servico(cliente_id, empresa_id)`. A constraint rejeita novos vínculos inválidos e exclusões que comprometeriam o histórico. A inclusão como `NOT VALID` mantém registros legados para auditoria antes de validar a população histórica em outro ambiente.

O cadastro de endereço brasileiro passou a rejeitar CEP não numérico, com comprimento incorreto ou composto somente por zeros. O backend aceita as representações válidas com e sem hífen e mantém o tratamento existente de endereços de outros países. O fluxo autenticado conferiu CEP, persistência, criação da OS, exclusão recusada, endereço preservado após rollback, inativação, consulta posterior e PDF. O artefato Jasper de OS anteriormente versionado em `target/` foi removido para o build copiar o recurso fonte atual.

A auditoria axe em Chromium encontrou controles sem nome acessível no indicador de carregamento e no fechamento do cadastro. Os nomes foram adicionados e o reteste eliminou as ocorrências das duas regras. O teste de teclado verifica a abertura via Enter e a identificação do botão de fechar. Contraste, foco, leitura assistiva e zoom real a 200% permanecem pendentes de homologação.

Os erros de regressão foram separados em empresas sem assinatura na fixture, fixtures com IDs sem FK válida, scripts de schema obsoletos, contratos atuais de CPF e API, e mocks anteriores às implementações atuais de comunicação, pesquisas e autenticação. As correções mantêm a validação comercial, usam grupos/empresas persistidos no PostgreSQL, verificam o filtro de tenant na contagem de pesquisas e usam o fuso da política de trial. O teste de JWT longo preserva o limite histórico de 255 caracteres e reproduz o servlet path real em logout.

### Rastreabilidade da retomada

O [inventário de controles](inventario-controles-retomada.csv) registra 218 entradas estáticas de bindings, navegação, ações e overlays nos dois templates principais. Dezesseis têm evidência associada e continuam em teste até completar os cenários individuais. O inventário ainda precisa incorporar estados e controles dinâmicos e associar contratos, permissões e persistência por elemento. O percentual global só poderá ser calculado depois de fechar esse denominador.

| ID | Regra | Frontend e API | Backend e persistência | Evidência e resultado |
| --- | --- | --- | --- | --- |
| CLI-R385-01 | Endereço brasileiro aceita CEP válido e rejeita letras, zeros e comprimento incorreto | Drawer de endereço, POST de endereços do cliente | `EnderecoClienteRequest`, `enderecos_clientes` | Aprovado no contrato HTTP com administrador no Chromium. Casos de edição e CEP externo ainda pendentes. |
| CLI-R385-02 | Cliente com OS vinculada tem exclusão recusada | DELETE de cliente | `ClienteService`, FK V385 | Aprovado no cenário com OS existente. O retorno 409 preservou também o endereço. |
| CLI-R385-03 | Inativar cliente mantém histórico vinculado | PUT de cliente, GET de OS e PDF | `ClienteService`, ordens e Jasper | Aprovado no caso autenticado com cliente inativado, OS consultável e PDF válido. |
| CLI-R385-04 | Fechar cadastro tem nome acessível | Cadastro rápido em `cliente.html` | Controle PrimeNG | Aprovado por Playwright e axe. |
| CLI-R385-05 | Indicador de carregamento tem nome acessível | `admin-layout.html` | Componente de progresso | Aprovado por axe nas seis combinações de largura e estado. |
| CLI-R385-06 | Busca paginada retorna total exato | GET de clientes com busca, página 0 e tamanho 25 | `ClienteSpecification`, `cliente` | Aprovado com mil registros sintéticos e 30 requisições sequenciais, p50 37,55 ms, p95 64,03 ms. Carga concorrente e volume de produção pendentes. |
| CLI-R385-07 | PDF real pode ser anexado, baixado sem alteração e removido | POST upload, GET download e DELETE de documento | `DocumentoClienteService`, `documentos_clientes` | Aprovado com o PDF da OS fictícia e cabeçalho `nosniff`. Interface e limites de arquivo ainda pendentes. |

A jornada H ficou comprovada para o histórico de OS e a jornada C avançou no trecho cliente, endereço, OS, consulta e impressão. A aprovação de toda a jornada C ainda exige execução, finalização e entrega. Permanecem abertas as jornadas integrais A, B, D, E, F e G e as partes financeira e fiscal da H.

Os dois casos condicionais da suíte ampla foram identificados. `preparaContaFicticiaDoPlaywright` é um provisionamento opt-in de transportadora. O caso de `TrialStripeSandboxIntegrationTest` depende da credencial autorizada da Stripe. Nenhum deles foi desabilitado nesta rodada.

Evidências da retomada em `/workspace/shared/gerenciar-clientes-retomada`. O pacote Playwright inclui HTML, JSON, XML, screenshots e traces com senha de QA e JWT redigidos. O vídeo ficou indisponível pela restrição no CDN do FFmpeg. A massa de carga foi removida após a medição.

### Comparativo verificado

| Indicador | Execução anterior | Retomada |
| --- | --- | --- |
| Playwright aprovados | 6 | 7, incluindo preservação de OS, rollback, impressão e anexos |
| Angular aprovados | 16 | 16 |
| Backend direcionado e Jasper | 28 | 28 aprovados na rodada completa |
| Regressão ampla | 462 | 464 |
| Aprovados backend | 421 | 462 |
| Falhas backend | 21 | 0 |
| Erros backend | 18 | 0 |
| Ignorados backend | 2 | 2, ambos condicionais conforme descrito acima |
| Campos homologados | Parcial | Parcial, com CEP brasileiro provado no contrato HTTP |
| Ações homologadas | Parcial | Parcial, com upload, download e remoção de PDF verificados via API |
| Jornadas completas | Parcial | Parcial, com preservação de histórico de OS verificada |
| Acessibilidade | Parcial | Parcial, com nomes acessíveis verificados em seis combinações |
| Performance | Pendente | Amostra local sequencial com mil clientes sintéticos |
| Integrações externas | Pendente | Pendente |
| Parecer HML | NO-GO | NO-GO |

**Gerenciar Clientes:** parcialmente homologado no PostgreSQL temporário. Os sete requisitos novos da tabela foram aprovados no recorte de cada caso. O inventário maior continua aberto. **Regressão geral:** suíte interna passou, com dois opt-ins registrados. **HML:** NO-GO enquanto faltarem jornadas, requisitos de acessibilidade e validação das integrações reais.
