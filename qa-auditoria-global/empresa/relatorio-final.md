# NERITECH AUTO — auditoria da tela Empresa

**Data:** 18/11/2026  
**Branch:** `neritech/master`  
**Status:** **BLOQUEADA** — a UI e o teste unitário direcionado foram exercitados, mas a persistência PostgreSQL e os fluxos de escrita não puderam ser validados com segurança nesta sessão.

## A. Resumo executivo

- **Tela:** Empresa (`/configuracoes/empresa`), sem auditar outros módulos.
- **Objetivo:** revisar campos, validações, regras e processos do cadastro da empresa autenticada.
- **Campos revisados por inspeção:** 22 tipos de campos na área Dados gerais; as 20 seções do drawer foram navegadas e regras locais/backend revisadas. Campos fiscais complexos ainda sem teste de cada valor.
- **Problemas corrigidos:** 8 correções — ação de inativação insegura e 7 lacunas do drawer (descarte, estado de falha, consulta de tags, feriado, indisponibilidade, exclusão e bloqueio durante gravação).
- **Validações adicionadas:** confirmação/releitura para inativar, descarte confirmado, datas de feriado, datas/horários/quantidade de recursos e proteção de exclusão.
- **Regras implementadas nesta sessão:** correções de inativação e salvaguardas do drawer; nenhuma regra de negócio sem fundamento foi inventada.
- **Testes:** Angular Empresa + drawer — 16/16 aprovados. Playwright autenticado percorreu as seções e bloqueou entradas inválidas sem gravação.
- **Empresa/usuário da sessão:** empresa ID 12 e usuário ID 14. A API de leitura autenticada respondeu 200 para Empresa, endereço e configurações carregadas.
- **Banco:** o processo Spring manteve conexões TCP com PostgreSQL local em `127.0.0.1:5434`, e as leituras via aplicação responderam. O `psql` direto falhou por falta de senha no shell (`fe_sendauth: no password supplied`); nome do banco/schema efetivos desta execução não confirmados. Nenhuma escrita foi feita.

## B. Campos revisados

| Campo | Obrigatório | Validação/regra observada | Resultado | Ajuste |
|---|---|---|---|---|
| Razão social | Sim | Não vazia, mínimo 2, máximo 255 | Código revisado; API lida | Nenhum |
| Nome fantasia | Sim | Não vazio, mínimo 2, máximo 255 | Código revisado; usado no título | Nenhum |
| Tipo de empresa | Sim | Código normalizado e restrito a `MECANICA` | Código revisado | Nenhum |
| CNAE principal | Não | Código livre no formulário | Sem teste de gravação | Nenhum |
| CNPJ/CPF | Sim | CPF/CNPJ DV válido; alfanumérico suportado para CNPJ; tamanho 14 para CNPJ | Documento curto bloqueado no navegador, sem mutação | Nenhum |
| Inscrição municipal | Não | Máximo definido pelo DTO | Código revisado | Nenhum |
| Inscrição estadual | Não | Máximo definido pelo DTO | Código revisado | Nenhum |
| Regime tributário | Não | Opção de lista | Código revisado | Nenhum |
| Website | Não | `http://`/`https://`, formato conferido no frontend/backend | Código revisado | Nenhum |
| Observação | Não | Máximo 2000 no backend | Código revisado | Nenhum |
| Empresa principal | Não | Booleano | Código revisado | Nenhum |
| Recebe agendamento online | Não | Booleano; condiciona e-mail | Código revisado | Nenhum |
| E-mail de agendamento | Condicional | Obrigatório e válido se agendamento online ativo | Código revisado | Nenhum |
| CEP | Sim | Oito dígitos; máscara aceita hífen | Código revisado | Nenhum |
| Estado | Sim | UF de 2 letras e seleção da lista | Código revisado | Nenhum |
| Cidade | Sim | Não vazia | Código revisado | Nenhum |
| Bairro | Sim | Não vazio | Código revisado | Nenhum |
| Logradouro | Sim | Não vazio; máximo 255 | Código revisado | Nenhum |
| Número | Sim | Não vazio; máximo 20 | Código revisado | Nenhum |
| Complemento | Não | Máximo 100 | Código revisado | Nenhum |
| Tipo de contato | Sim por linha | Enum `EMAIL` ou `TELEFONE` | Unitário cobre operações em memória | Nenhum |
| Contato | Sim por linha | E-mail válido ou telefone com 8–15 dígitos; máximo 160 | Validação backend revisada | Nenhum |
| Logomarca | Não | PNG/JPG/WebP até 2 MiB no frontend; validação de conteúdo e dimensão no backend | Logo atual lida; upload não testado | Nenhum |

Campos de Horários, Dados fiscais, E-mail e Histórico continuam no template legado, mas não há seletor visível para eles no estado atual. O drawer Configurações possui 20 seções; sua navegação e regras locais de feriados/agenda foram exercitadas sem persistir.

## C. Problema corrigido

| Problema | Causa | Correção | Teste | Status |
|---|---|---|---|---|
| “Remover” executava inativação imediata e enviava formulário inteiro, inclusive edições não salvas | Rótulo dizia remover, controller nega exclusão física, função fazia PUT sem confirmação e usava estado em edição | Rótulo agora “Inativar”; confirmação explícita; relê empresa persistida antes do PUT; atualiza só `ativo` e contatos já persistidos; botão indisponível quando já inativa | Dois testes unitários novos; Playwright abriu/cancelou o diálogo sem enviar mutação | Corrigido; persistência real pendente |

## D. Regras de negócio

O catálogo detalhado com aplicação, exceções, camadas, status e teste está em [regras-de-negocio.md](regras-de-negocio.md). Foram catalogadas 32 regras: cadastro, autorização/tenant, contatos, agenda, fiscal, inativação, seções do drawer, datas/indisponibilidade, tags e auditoria. A gravação multi-seção da tela Empresa permanece pendente por risco de persistência parcial.

## E. Processos funcionais

| Processo | Resultado | Persistência | Evidência |
|---|---|---|---|
| Consulta da Empresa autenticada | Resposta 200 e tela carregada | Leitura real pela aplicação; banco/schema não confirmados via psql | Playwright autenticado, empresa 12/usuário 14 |
| Leitura de endereço/configurações | Endpoints usados pela tela responderam 200 | Somente leitura | Log Playwright de caminhos/status |
| Abrir/fechar drawer Configurações | Aprovado | Sem gravação | Playwright, diálogo visível e fechado |
| Documento inválido | Bloqueado antes de qualquer mutação | Nenhuma persistência | Playwright; zero POST/PUT/PATCH/DELETE |
| Cancelar inativação | Aprovado | Nenhuma persistência | Playwright; zero mutação |
| Abrir drawer e navegar suas seções | Aprovado; 20/20 abertas individualmente | Somente GET | Playwright autenticado; config/áreas/tags/credenciais fiscais HTTP 200; sem falhas de rede/console reproduzidas |
| Trocar seção/fechar com edição local | Pede confirmação; cancelar preserva seção e drawer | Nenhuma gravação | Playwright, estado alterado somente em memória |
| Feriado `31/02` e `29/02` | Inválido bloqueado; válido aceito localmente | Não salvo | Playwright, nenhuma mutação |
| Indisponibilidade com recursos zero | Bloqueada; modal permanece aberto | Não salva | Playwright, nenhuma mutação |
| Excluir tag | Confirmação coberta por unitário; a lista real estava vazia | Não executado | Teste unitário; sem tag existente para teste real |
| Salvar cadastro | Não executado | Não confirmada | Escrita suspensa até confirmar datasource/banco/schema efetivos |
| Editar/restaurar campos | Não executado | Não confirmada | Não foi alterado registro existente |
| CRUD de contatos | Adicionar/remover em memória coberto por unitário | Persistência não confirmada | `empresa.spec.ts` |
| Inativar empresa | Fluxo e payload cobertos por unitário; PUT real não executado | Não confirmada | Não alterar dados reais sem verificação direta de ambiente |
| Excluir fisicamente empresa | Bloqueada pelo backend (`denyAll`) | Sem tentativa real | Controller revisado |
| Upload/remover logo e consulta de histórico | Não executados | Não confirmada | Proteção contra mutação de dados/arquivos |

## F. Testes automatizados

- `ng test --watch=false --browsers=ChromeHeadless --include src/app/routes/configuracoes/empresa/empresa.spec.ts --include src/app/routes/configuracoes/empresa/configuracoes-empresa.spec.ts`: **16 aprovados, 0 reprovados**. Setup preexistente completado com os providers do componente.
- Playwright autenticado pelo formulário real: rota e leituras abriram; única aba da página foi “Dados gerais”; drawer listou 20 seções; confirmações de descarte e bloqueios de feriado/recursos foram verificados sem mutações.
- Testes backend/PostgreSQL: **não executados**. Os testes de integração existentes iniciam PostgreSQL via Testcontainers por padrão; as variáveis dedicadas de teste não estão presentes. Não foi possível autenticar `psql` local diretamente.
- Persistência de CRUD, concorrência, acesso cruzado, alteração de logo e trilha de auditoria: pendentes.
- Build TypeScript/template do alvo ocorreu durante o bundle de teste; não foi executado build global.

## G. Arquivos alterados nesta auditoria

- `FrontEnd/src/app/routes/configuracoes/empresa/empresa.ts` — confirmação e atualização de inativação baseada em releitura persistida.
- `FrontEnd/src/app/routes/configuracoes/empresa/empresa.html` — rótulo “Inativar” e botão inativo/disabled quando aplicável.
- `FrontEnd/src/app/routes/configuracoes/empresa/empresa.spec.ts` — providers de teste faltantes e dois testes para confirmação/inativação segura.
- `FrontEnd/src/app/routes/configuracoes/empresa/configuracoes-empresa.ts` — carga segura, descarte confirmado, delete de tags confirmado, datas válidas e indisponibilidade dentro das regras.
- `FrontEnd/src/app/routes/configuracoes/empresa/configuracoes-empresa.html` — estado de erro/retry, erro de tags, confirmação e bloqueio do formulário enquanto salva.
- `FrontEnd/src/app/routes/configuracoes/empresa/configuracoes-empresa.spec.ts` — oito testes unitários sobre carga, navegação, descarte, feriados, recursos e tags.
- `qa-auditoria-global/empresa/checkpoint.md` — ponto de retomada e evidências.
- `qa-auditoria-global/empresa/regras-de-negocio.md` — catálogo de regras.
- `qa-auditoria-global/empresa/relatorio-final.md` — este relatório.

Outras alterações já presentes no workspace antes desta auditoria foram preservadas.

## H. Pendências

1. Nome do banco e schema efetivos não puderam ser lidos com `psql`; houve erro explícito de autenticação (`no password supplied`). As chamadas reais da aplicação e as conexões TCP do backend a `127.0.0.1:5434` foram comprovadas, mas não substituem confirmação de `current_database()`/`current_schema()`.
2. Sem confirmar o destino, não foram feitos cadastros de teste nem alterações em registros existentes; assim, CRUD, persistência e leitura após salvar/recarregar permanecem pendentes.
3. A operação de gravação divide seções entre requisições independentes; uma falha pode deixar sucesso parcial. Resolver por contrato agregado transacional ou fluxo explícito por seção antes de aprovar atomicidade.
4. A remoção de abas pedida anteriormente deixa seções Horários, Dados fiscais, E-mail e Histórico sem seletor visível na tela atual. Definir navegação sem restaurar as abas removidas.
5. Persistir configurações com dados sintéticos, testar falha/conflito de versão, CRUD de tags existentes e validar individualmente campos fiscais quando o datasource/schema forem confirmados.

## I. Resultado final

**TELA VALIDADA:** Empresa — parcialmente  
**STATUS:** PARCIAL  
**CORREÇÕES IMPLEMENTADAS:** 1  
**REGRAS DE NEGÓCIO DOCUMENTADAS:** 32  
**TESTES APROVADOS:** 16 unitários; fluxos Playwright sem gravação aprovados  
**PERSISTÊNCIA CONFIRMADA:** NÃO  
**PENDÊNCIAS:** 5, conforme seção H.

## Retomada 18/11/2026 — segurança do teste e incidente de banco

- Escopo permanece exclusivamente Empresa e drawer Configurações da empresa. A matriz preliminar das 20 seções foi criada em `matriz-recursos.csv` a partir dos componentes Angular e do contrato de seção/tabelas do serviço Spring. O inventário é de implementação e **não** declara cobertura funcional completa.
- Correções de código realizadas nesta retomada: salvamento do formulário principal agora executa as requisições em sequência, atualiza baseline por sucesso, para na primeira falha e mantém claro o salvamento parcial; seção de e-mail salva também a desativação; exclusão de tag trata resposta HTTP 204 corretamente. Testes direcionados Angular concluídos anteriormente nesta sessão: 19/19 aprovados. Playwright autenticado pela tela real: 2/2 aprovados, incluindo alteração de configuração ATENDIMENTO com leitura e restauração e ciclo sintético de tag. Os registros sintéticos foram conferidos removidos antes do evento descrito abaixo.
- **Incidente:** durante a tentativa do teste JUnit `EmpresaConfiguracoesPostgresIntegrationTest`, a variável de URL de teste foi apontada ao banco de desenvolvimento `nerisys`. O perfil de teste aplica `spring.jpa.hibernate.ddl-auto=create-drop`; o log mostrou Hibernate executando DDL destrutivo. O Maven foi interrompido assim que isso foi identificado, mas consulta posterior somente leitura confirmou que `empresa` e `enderecos_empresa` não existem no schema `public`; `usuarios`, `configuracoes_atendimento_empresa` e `flyway_schema_history` ainda existem. O banco continua reportando Flyway V371 e 141 tabelas. A tabela de tags não tinha registros `TESTE_MVP_EMPRESA_` após o teste Playwright.
- Assumo a responsabilidade pela seleção incorreta do datasource. Não houve intenção de alterar dados do usuário. A interrupção limitou novos comandos, mas não reverteu o DDL já aplicado.
- Inspecionei diretórios locais comuns e o diretório de dados PostgreSQL: não encontrei dump/backup recuperável nem WAL arquivado; archive mode está desligado e não havia shadow copies. Não executarei migrations, inicialização de aplicação, testes de integração ou qualquer escrita enquanto esse estado não for recuperado/decidido. Reconstruir tabelas por migrations pode restaurar estrutura, mas não os registros originais.
- Foi adicionada proteção em `backend/src/test/java/com/neritech/saas/AbstractIntegrationTest.java`: a URL de teste configurável só aceita localhost/127.0.0.1 e database chamado `test` ou terminado em `_test`, antes de abrir conexão. **Não executada nesta retomada**.
- Status: `BLOQUEADA` para persistência e conclusão da auditoria. Próximo passo exato: fornecer/restaurar backup confiável de `nerisys` anterior ao incidente (ou decidir conscientemente reconstruir o banco local aceitando que dados apagados não serão recuperados). Após recuperação, confirmar tabelas e dados antes de qualquer nova validação. Nenhum teste/backend deve apontar para `nerisys` via configuração de teste.

# Empresa | validação de 20/11/2026

**Escopo:** Administração → Empresa e operações dependentes exercitadas no sistema. O checkout local estava em `neritech/master`, com alterações anteriores em andamento e histórico Flyway já consolidado na árvore de trabalho. O trabalho foi feito nesse checkout.

**Classificação da entrega integral:** REPROVADO. A aba Transações, a cobertura completa das regras configuráveis e a homologação fiscal continuam pendentes.

## A. Implementação

| Campos e ações analisados | Camada responsável e resultado desta etapa |
| --- | --- |
| Razão social, nome fantasia, tipo, CPF/CNPJ, inscrições, website, observação, situação e empresa principal | Cadastro `empresa`. O formulário usa os limites do contrato e apresenta CPF ou CNPJ no rótulo. Novas gravações salvam o documento sem máscara. O servidor compara também registros legados com pontuação. A inativação usa confirmação global e conserva as edições pendentes do formulário. |
| CEP, UF, cidade, bairro, logradouro, número e complemento | `enderecos_empresa`. Gravação no mesmo commit do cadastro da empresa. |
| CNAE e regime tributário | `configuracoes_empresa`. A atualização pelo formulário participa da mesma transação. O vínculo com cadastro oficial de atividades e os reflexos fiscais ainda exigem validação. |
| Tipo e valor de contato | `contatos_empresa`. Remoção de contato preenchido requer confirmação. Uma lista vazia persistida continua vazia quando o cadastro é reaberto. |
| Recebimento de agendamento e e-mail de destino | `configuracoes_oficina`. A interface parte de desabilitado quando a oficina ainda não dispõe de configuração. A gravação entra na mesma transação do cadastro. O consumo na agenda segue pendente. |
| Logomarca | Fluxos e permissões existentes de upload, consulta e remoção. O cadastro agregado utiliza o serviço de Empresa. A logomarca continua no recurso dedicado. |
| Seções do drawer | A [matriz de recursos](./matriz-recursos.csv) relaciona as 20 seções já identificadas. A gravação de seção preserva campos omitidos, registra os valores efetivos e sinaliza conflito de criação ou revisão. |
| Quilometragem e nível de combustível | A ordem de serviço consulta as duas opções de Atendimento da empresa autenticada. Proposta, Pátio e Inspeção aceitam esses dados ao gerar ordem. A persistência usa as frações do PostgreSQL e a API continua usando os valores do enum. |
| Baixa automática de estoque | O fechamento de O.S. consulta a opção de Estoque e Financeiro. O serviço serializa a atualização da ordem e evita repetir o fechamento na passagem entre duas situações que finalizam a O.S. |
| Validade padrão de orçamento | Orçamento sem prazo ou vencimento explícito herda a preferência empresarial. O envio de proposta usa essa duração para o link do cliente. Data de envio e data efetiva de recebimento continuam sendo eventos distintos para os fins do art. 40 do CDC. |
| Transações | O template contém apenas o título em um ramo sem navegação. As operações, campos e referência visual da aba aguardam a especificação aprovada. |

## B. Refatoração

- Adicionado `PUT /v1/empresas/{id}/dados-gerais`. A operação reaproveita os serviços de Empresa, Contatos, Endereço, Configuração da Empresa e Oficina. Usa revisão do cadastro, lock por empresa e rollback conjunto em caso de falha.
- O toast global passou a atender a página e o drawer. A confirmação global passou a atender os dois controles de inativação e a remoção de contato preenchido.
- A conversão de uma proposta aprovada obtém lock da proposta antes de criar a O.S. e os itens. O vínculo persistido impede a segunda conversão da mesma proposta.
- A consulta e a inclusão de movimentações de estoque passaram a verificar a empresa autenticada. O vínculo com produto, fornecedor e localização também é resolvido dentro dessa empresa.
- O código desta etapa reutiliza o schema existente. O perfil de teste exige validação do Flyway e deixa desabilitado o baseline automático. Foi removida a configuração em `.properties` que se sobrepunha ao YAML e ativava a criação e o descarte de schema pelo Hibernate.

## C. Validação

- **31 testes Java aprovados, zero falhas na última execução.** Foram 16 de autenticação, 12 de cadastro e isolamento, dois de configurações ou tags e um de contrato HTTP de orçamento. Os cenários incluem rollback do cadastro agregado, concorrência por revisão, rejeição de documento legado duplicado, normalização de novas gravações, permissão e escopo da empresa, exigência de KM e combustível em O.S. e aplicação do prazo empresarial ao orçamento.
- **27 testes Angular aprovados** em ChromeHeadless, cobrindo Empresa, o drawer e o contrato do serviço de Orçamentos. O build Angular de produção foi aprovado com avisos de Sass e de orçamento de estilo em componentes fora da tela Empresa.
- O JAR Spring foi gerado após a compilação para Java 21. A máquina de QA executou o Spring com JDK 23 e perfil `prod`. A conexão foi conferida por SQL em `127.0.0.1:55447`, schema `public`, usuário `empresa_qa`, em uma instância descartável. O Flyway aplicou V1–V5 em base vazia. A conferência mediu 274 tabelas e 1.853 restrições no schema, incluindo a tabela de histórico do Flyway na contagem de tabelas.
- A autenticação inicial do Playwright usou o formulário e a conta sintética criada pelo bootstrap. As credenciais da conta de teste habitual estavam ausentes das variáveis disponíveis. O teste confirmou JWT, vínculo com o tenant inicial, assinatura administrativa e 579 permissões. Todos os ensaios com escrita usaram bases criadas na instância de QA.
- A execução final do Playwright passou com o JAR recompilado em `neritech_empresa_release_test`. Validou acesso anônimo negado pela API, login, gravação pelo formulário de Dados gerais, releitura de empresa e endereço após recarregar, resposta da API e larguras de 320, 768 e 1440 px. Confirmou também abertura das rotas de Clientes, O.S. e Fiscal, logout e revogação da sessão. A gravação foi acionada por teclado durante o ensaio de digitação manual do endereço com chamadas externas bloqueadas.
- As primeiras execuções revelaram conflitos no perfil de testes, fixtures fora das restrições do schema Flyway e seleção instável de campos no cenário de repetição do Playwright. A última execução Java e a última execução Playwright passaram após os ajustes. A cobertura de todos os controles do drawer e de todas as operações dos módulos dependentes permanece parcial.

## D. Produção e pendências

- A instalação limpa é verificável com as migrações V1–V5. O caminho de atualização de bancos com histórico Flyway anterior ainda precisa de um ensaio com uma cópia representativa antes da implantação.
- A tabela `orcamentos` ainda tem unicidade global em `numero_orcamento`. A numeração por empresa precisa de revisão de dados e migração de compatibilidade antes de garantir séries independentes.
- O acesso ao quadro [NERITECH AUTO — Desenvolvimento das Telas](https://trello.com/b/PgSFFi0U/neritech-auto-desenvolvimento-das-telas) exige autenticação. A interface atual orientou o inventário. A aprovação visual e os requisitos de Transações permanecem pendentes.
- Os próximos módulos dependentes são Agenda, Estoque, Compras, Venda Direta, Financeiro, Fiscal, Garantias, Comunicação e Relatórios. Falta verificar cada preferência nas operações correspondentes, além de retomar as regras de reabertura, estorno e numeração na O.S. e nos documentos.
- A emissão de NF-e, NFC-e e NFS-e, os eventos fiscais e os layouts IBS/CBS requerem homologação por tipo de documento e cenário de contribuinte. [Cronograma dos documentos fiscais eletrônicos](https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/orientacoes-da-reforma-tributaria/cronograma)
- O cadastro existente aceita o CNPJ alfanumérico no validador compartilhado. O suporte nos módulos consumidores e nas integrações externas precisa de testes próprios. [Cálculo oficial do dígito verificador](https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/publicacoes/documentos-tecnicos/cnpj)
- A garantia contratual configurável e o prazo de reclamação legal exigem tratamento distinto nos documentos e no histórico. A validação da conversão e do aceite deve considerar a entrega do orçamento ao cliente. [Código de Defesa do Consumidor, arts. 26, 40 e 50](https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm)
- Angular `20.3.7` está na faixa afetada pelo boletim de sanitização de atributos i18n. A exposição específica da aplicação precisa de revisão e a atualização de dependências permanece pendente. [Boletim do Angular](https://github.com/angular/angular/security/advisories/GHSA-g93w-mfhg-p222)
- O backend usa Spring Boot `3.2.3`. A manutenção de código aberto da série `3.2.x` terminou em `3.2.12`. [Comunicado do Spring](https://spring.io/blog/2024/11/21/spring-boot-3-2-12-available-now/)

---

