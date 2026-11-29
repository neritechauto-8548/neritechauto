# Empresa — catálogo de regras de negócio

Status se refere ao código atual. “Teste” distingue teste unitário, interação sem gravação e validação ainda pendente com PostgreSQL real.

## Regras existentes

### RN-EMP-001 — Razão social obrigatória
- **Aplicação:** criação/atualização cadastral.
- **Validação/comportamento:** não nula, não vazia e mínimo de 2 caracteres; máximo de 255 no DTO.
- **Exceções/mensagem:** entrada ausente ou curta é recusada com erro de regra de negócio.
- **Camadas:** Angular e `EmpresaService.validarEmpresa`; DTO limita tamanho.
- **Antes/final:** existente / mantida.
- **Teste:** coberta pelo código; fluxo inválido da tela bloqueado sem chamada de gravação. Teste de serviço backend não executado nesta sessão.

### RN-EMP-002 — Nome fantasia obrigatório
- **Aplicação:** criação/atualização.
- **Validação/comportamento:** não nulo, não vazio, mínimo 2 e máximo 255 caracteres.
- **Camadas:** Angular, serviço de domínio e DTO.
- **Antes/final:** existente / mantida.
- **Teste:** código revisado; integração backend pendente.

### RN-EMP-003 — Tipo de empresa permitido
- **Aplicação:** gravação do cadastro.
- **Validação/comportamento:** tipo obrigatório; valor normalizado para código e restringido a `MECANICA` pelo serviço.
- **Camadas:** frontend e backend.
- **Antes/final:** existente / mantida.
- **Teste:** revisão de código; persistência pendente.

### RN-EMP-004 — CPF/CNPJ obrigatório e válido
- **Aplicação:** cadastro/edição.
- **Validação/comportamento:** aceita CPF numérico ou CNPJ numérico/alfanumérico com dígitos verificadores; bloqueia comprimento inválido, documento malformado e sequência repetida de 14 caracteres iguais.
- **Exceções/mensagem:** documento inválido bloqueia envio; o blur pode classificar documento numérico incompleto como CPF até o usuário completar a entrada.
- **Camadas:** `isValidCpf`, `isValidCnpj`, validador backend e serviço.
- **Antes/final:** existente / mantida.
- **Teste:** Playwright tentou valor curto, mensagem de validação exibida e nenhuma requisição mutável ocorreu; validador backend não executado nesta sessão.

### RN-EMP-005 — Documento único
- **Aplicação:** cadastro/edição.
- **Validação/comportamento:** não permite CPF/CNPJ pertencente a outra empresa; a própria empresa pode manter seu documento.
- **Camadas:** consulta de domínio e constraint única em `empresa.cnpj`.
- **Antes/final:** existente / mantida.
- **Teste:** código revisado; cenário PostgreSQL pendente.

### RN-EMP-006 — E-mail cadastral válido quando informado
- **Aplicação:** API de Empresa.
- **Validação/comportamento:** e-mail não vazio precisa seguir formato; DTO também contém `@Email` e limite de 120. O campo não é exibido na seção geral atual; contatos são editados em lista própria.
- **Camadas:** DTO e serviço backend.
- **Antes/final:** existente / mantida.
- **Teste:** revisão de código; não houve gravação.

### RN-EMP-007 — Site usa HTTP ou HTTPS
- **Aplicação:** site preenchido.
- **Validação/comportamento:** exige prefixo `http://` ou `https://` e conteúdo de domínio; tamanho máximo 120.
- **Camadas:** Angular e backend.
- **Antes/final:** existente / mantida.
- **Teste:** revisão de código; fluxo persistente pendente.

### RN-EMP-008 — Data de abertura não pode ser futura
- **Aplicação:** campo enviado pela API de cadastro.
- **Validação/comportamento:** data posterior à data corrente é rejeitada.
- **Camadas:** domínio backend; campo não está na seção visível Dados gerais.
- **Antes/final:** existente / mantida.
- **Teste:** revisão de código; integração pendente.

### RN-EMP-009 — Isolamento por empresa e permissão
- **Aplicação:** endpoints de empresa e configurações.
- **Validação/comportamento:** ID solicitado deve corresponder ao tenant autenticado; rotas exigem papel/autoridade apropriados. Resposta de empresa diferente é recusada.
- **Camadas:** `TenantAccess` e `@PreAuthorize` nos controllers.
- **Antes/final:** existente / mantida.
- **Teste:** Playwright autenticado leu os endpoints correspondentes com 200 para a empresa da sessão; teste cruzado backend não foi executado nesta sessão.

### RN-EMP-010 — Controle otimista de concorrência
- **Aplicação:** atualização cadastral.
- **Validação/comportamento:** a versão enviada precisa coincidir com a atual; divergência retorna conflito e pede recarga.
- **Camadas:** serviço de cadastro e entidade versionada.
- **Antes/final:** existente / mantida.
- **Teste:** revisão de código; conflito não foi provocado em dados reais.

### RN-EMP-011 — Contatos normalizados e auditados
- **Aplicação:** lista de contatos submetida com o cadastro.
- **Validação/comportamento:** tipo obrigatório é E-mail ou Telefone; valor não vazio, limite 160; e-mail precisa ser válido; telefone deve ter de 8 a 15 dígitos. A substituição preserva ordem enviada e registra auditoria.
- **Camadas:** validação frontend, DTO, `ContatoEmpresaService`, transação e log.
- **Antes/final:** existente / mantida.
- **Teste:** unitário cobre adicionar/remover linhas em memória; validação real/persistência pendente.

### RN-EMP-012 — Endereço principal válido
- **Aplicação:** endereço da empresa.
- **Validação/comportamento:** CEP de 8 dígitos (com ou sem hífen), logradouro, número, bairro, cidade e UF de 2 letras são obrigatórios; complemento é opcional. A busca por CEP pede confirmação se já houver dados para não os sobrescrever silenciosamente.
- **Camadas:** Angular e `EnderecoEmpresaRequest`/serviço; isolamento por tenant.
- **Antes/final:** existente / mantida.
- **Teste:** revisão de código; chamada externa/persistência não executadas.

### RN-EMP-013 — Agendamento online exige e-mail de recebimento
- **Aplicação:** quando `permiteAgendamentoOnline` estiver ligado.
- **Validação/comportamento:** endereço de e-mail é obrigatório e validado; o controle fica condicionado ao checkbox.
- **Camadas:** Angular e configuração operacional.
- **Antes/final:** existente / mantida.
- **Teste:** revisão de código; sem gravação nesta sessão.

### RN-EMP-014 — Horários e intervalos coerentes
- **Aplicação:** configuração de funcionamento.
- **Validação/comportamento:** abertura e fechamento do mesmo período devem ser informados em conjunto e fechamento posterior à abertura; domingo exige ambos quando habilitado; intervalo exige início e fim coerentes quando habilitado.
- **Camadas:** Angular e validações do backend/configuração.
- **Antes/final:** existente / mantida.
- **Teste:** código revisado; seção não está acessível por uma aba visível após a remoção solicitada; validação funcional pendente.

### RN-EMP-015 — Limites operacionais
- **Aplicação:** margem de lucro, dias de garantia, duração/antecedência do agendamento e moeda.
- **Validação/comportamento:** margem 0–100%; garantia não negativa; duração mínima 5 minutos; moeda com 3 caracteres.
- **Camadas:** Angular e configuração da oficina.
- **Antes/final:** existente / mantida.
- **Teste:** código revisado; testes de limites e persistência pendentes.

### RN-EMP-016 — Parâmetros fiscais coerentes
- **Aplicação:** CFOP, alíquotas, código municipal e ambiente de emissão.
- **Validação/comportamento:** CFOP, se preenchido, tem 4 dígitos; alíquotas ficam entre 0 e 100%; código municipal tem 7 dígitos; produção avisa; certificado informado exige senha e certificado expirado avisa sem bloquear.
- **Camadas:** Angular e DTOs/configuração fiscal; segredo/certificado exige tratamento protegido.
- **Antes/final:** existente / mantida.
- **Teste:** código revisado, sem edição ou emissão fiscal nesta sessão.

### RN-EMP-017 — Upload seguro de logomarca
- **Aplicação:** upload/remover logo.
- **Validação/comportamento:** frontend limita a imagem a PNG/JPG/WebP e 2 MiB; backend confere conteúdo/magic bytes, tipo real, decodificação e dimensões até 4096 × 4096; o caminho físico não é exposto no histórico.
- **Camadas:** componente, `EmpresaLogoStorageService`, autorização e trilha de auditoria.
- **Antes/final:** existente / mantida.
- **Teste:** leitura de logo respondeu 200; nenhum arquivo enviado/removido.

### RN-EMP-018 — Exclusão física de empresa bloqueada
- **Aplicação:** tentativa de excluir tenant.
- **Validação/comportamento:** endpoints de criação/exclusão estão negados (`denyAll`); a operação disponível é inativação lógica.
- **Camadas:** autorização backend.
- **Antes/final:** existente; o rótulo/fluxo frontend era ambíguo e sem confirmação / corrigido para “Inativar”, com confirmação, leitura do registro persistido e preservação dos campos locais não salvos.
- **Exceções/mensagem:** cancelamento não grava; erro de autorização/conflito é exibido pela tela.
- **Teste:** unitário cancelou sem acesso ao serviço e confirmou PUT usando estado persistido; Playwright abriu e cancelou o diálogo sem mutação. PUT real não executado.

### RN-EMP-019 — Auditoria de alterações
- **Aplicação:** alterações cadastrais, contatos e logo.
- **Validação/comportamento:** alterações têm histórico; logo registra estado de marca sem expor caminho físico.
- **Camadas:** serviços transacionais e tabela de auditoria.
- **Antes/final:** existente / mantida.
- **Teste:** código revisado; consulta histórica da sessão não foi validada por UI e nenhuma escrita ocorreu.

### RN-EMP-020 — Salvamento de várias seções
- **Aplicação:** botão Salvar quando dados cadastrais/endereço/configurações mudam.
- **Comportamento atual:** a tela cria requisições independentes e executa `forkJoin`; transações dos endpoints não formam uma única transação do banco. Se uma chamada falhar depois de outras concluírem, pode haver persistência parcial.
- **Camadas:** frontend `salvar()` e endpoints independentes.
- **Antes/final:** risco observado / pendente; solução integral requer operação backend agregada/transacional ou contrato explícito de salvamento por seção.
- **Teste:** revisão de código; falha parcial não foi provocada.

## Decisões ainda não aprovadas

- Como disponibilizar Horários, Dados fiscais, E-mail e Histórico sem restaurar as abas “Transações” e “Configurações” que foram removidas a pedido do usuário. A remoção foi preservada e não foi feita mudança de navegação nesta auditoria.

## Configurações da empresa — drawer da tela Empresa

### RN-CFG-001 — Sessão e escopo da empresa
- **Aplicação:** consulta e gravação das configurações do drawer, inclusive tags.
- **Comportamento:** endpoints exigem role/autoridade administrativa; tenant é obtido da sessão e queries são limitadas por `empresa_id`.
- **Camadas:** `@PreAuthorize`, `TenantAccess.requireCurrent()` e serviços de persistência.
- **Status:** existente e mantida.
- **Teste:** leituras autenticadas da sessão da empresa 12 retornaram HTTP 200; teste cruzado PostgreSQL não executado.

### RN-CFG-002 — Campos permitidos e seções persistidas
- **Aplicação:** leitura/gravação de cada seção.
- **Comportamento:** backend usa allowlist para seções/chaves; cada seção tem tabela de domínio própria e listas auxiliares normalizadas (feriados, indisponibilidades, contatos, séries etc.), não uma configuração genérica em JSON.
- **Camadas:** `ConfiguracaoComplementarEmpresaService` e controller.
- **Status:** existente e mantida.
- **Teste:** mapeamento e allowlist revisados; nenhuma gravação feita.

### RN-CFG-003 — Concorrência e auditoria
- **Aplicação:** PUT de seção.
- **Comportamento:** seção existente exige versão; divergência retorna 409. Escrita da seção, sincronização de listas e log de alteração são transacionais.
- **Camadas:** serviço backend, controle de versão e trilha em `logs_alteracoes`.
- **Status:** existente e mantida.
- **Teste:** código revisado; integração/persistência real pendente.

### RN-CFG-004 — Tipos e limites numéricos/textuais
- **Aplicação:** qualquer chave recebida.
- **Comportamento:** booleanas exigem boolean; números são não negativos e têm limite 100 para percentuais e 1.000.000 para os demais; textos têm limite 500 ou 5.000 para termos/informações; forma de pagamento usa apenas códigos aceitos.
- **Camadas:** validação central backend e controles Angular.
- **Status:** existente e mantida.
- **Teste:** revisão de código; limites backend não foram exercitados por integração.

### RN-CFG-005 — Descarte de edição requer confirmação
- **Aplicação:** fechar drawer ou mudar de seção com alterações locais.
- **Comportamento:** cancelar confirmação mantém seção e drawer; confirmar restaura baseline antes de navegar/fechar.
- **Camadas:** `ConfirmationService`, componente e template.
- **Status:** ausente antes desta continuação; implementada.
- **Teste:** Playwright abriu os avisos para trocar seção e fechar, cancelou e verificou que a seção/overlay permaneceram; unitários cobrem descarte confirmado/cancelado.

### RN-CFG-006 — Falha ao carregar bloqueia edição baseada em padrão
- **Aplicação:** erro ao consultar configurações.
- **Comportamento:** padrões permanecem apenas como fallback de inicialização; em erro, campos não são exibidos nem salváveis e há ação de tentar novamente. Reversão limpa versões/baselines antigos.
- **Camadas:** componente e template.
- **Status:** falha de segurança de estado corrigida nesta continuação.
- **Teste:** unitário simula falha, altera dado local e confirma que não há chamada de salvamento.

### RN-CFG-007 — Falha de tags é distinta de lista vazia
- **Aplicação:** GET de tags de itens.
- **Comportamento:** erro de consulta mostra alerta e retry, sem apresentar “Não há dados”.
- **Camadas:** componente e template.
- **Status:** erro era silenciado; corrigida.
- **Teste:** unitário simula falha e verifica mensagem; endpoint de tags respondeu 200 no navegador.

### RN-CFG-008 — Exclusão de tag exige confirmação
- **Aplicação:** excluir tag de item existente.
- **Comportamento:** solicita confirmação; backend valida grupo/tenant e registra auditoria na exclusão transacional.
- **Camadas:** componente, `ConfirmationService`, `ItensConfiguracaoService`.
- **Status:** exclusão imediata corrigida no frontend.
- **Teste:** unitário confirma cancelamento sem chamar API. Não havia tag real para testar a ação no navegador.

### RN-CFG-009 — Descrição e cor da tag
- **Aplicação:** criação/edição.
- **Comportamento:** descrição entre 2 e 100 caracteres; cor deve pertencer à paleta autorizada.
- **Camadas:** frontend e backend.
- **Status:** existente e mantida.
- **Teste:** código revisado; POST não executado.

### RN-CFG-010 — Feriado deve existir no calendário
- **Aplicação:** entrada `DD/MM` anual ou `DD/MM/AAAA` pontual.
- **Comportamento:** aceita somente dia/mês real; `DD/MM` usa ano bissexto de referência para validar 29/02; backend limita 200 entradas e valida antes de gravar.
- **Camadas:** componente e serviço backend.
- **Status:** frontend aceitava datas impossíveis; corrigida.
- **Teste:** Playwright bloqueou `31/02` e aceitou `29/02` somente no estado local; nenhuma mutação foi enviada.

### RN-CFG-011 — Indisponibilidade de agenda completa e coerente
- **Aplicação:** indisponibilidade por quantidade de recursos ou empresa inteira.
- **Comportamento:** descrição obrigatória até 120, data real, horários válidos e fim posterior ao início; quantidade inteira entre 1 e 10.000. Mantém `recursos` no intervalo também quando “Todos os recursos” está ligado, conforme o contrato atual do backend.
- **Camadas:** modal Angular e validador backend.
- **Status:** frontend não validava data/quantidade; alinhada ao backend.
- **Teste:** Playwright enviou localmente quantidade zero; modal ficou aberto e mostrou erro. Sem gravação.

### RN-CFG-012 — Conteúdo bloqueado durante gravação
- **Aplicação:** salvar seção ou excluir tag.
- **Comportamento:** bloqueia clique repetido, edição concorrente e fechamento durante a operação pendente.
- **Camadas:** estado `saving`, `inert` e handlers do drawer.
- **Status:** controles podiam continuar acessíveis; corrigida.
- **Teste:** template compilado na suíte Angular; não foi induzido atraso de API real.
