package com.neritech.saas.trial.service;

import com.neritech.saas.common.mail.EmailService;
import com.neritech.saas.empresa.domain.Empresa;
import com.neritech.saas.empresa.service.EmpresaService;
import com.neritech.saas.gestaoUsuarios.domain.GrupoUsuario;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.gestaoUsuarios.service.AuthService;
import com.neritech.saas.gestaoUsuarios.service.GrupoUsuarioService;
import com.neritech.saas.rh.domain.Funcionario;
import com.neritech.saas.rh.domain.enums.StatusFuncionario;
import com.neritech.saas.rh.repository.FuncionarioRepository;
import com.neritech.saas.trial.dto.TrialRegisterRequest;
import com.neritech.saas.trial.dto.TrialRegisterResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@lombok.extern.slf4j.Slf4j
public class TrialService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final EmpresaService empresaService;
    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;
    private final SmsCodigoService smsCodigoService;
    private final FuncionarioRepository funcionarioRepository;
    private final GrupoUsuarioRepository grupoUsuarioRepository;
    private final GrupoUsuarioService grupoUsuarioService;
    private final JdbcTemplate jdbcTemplate;
    private final ElegibilidadeTesteService elegibilidadeTesteService;
    private final DocumentoSegurancaService documentoSegurancaService;
    private final com.neritech.saas.empresa.service.StripeTrialService stripeTrial;
    private final AuthService authService;

    @Value("${trial.legal.version:}") private String versaoLegalVigente;
    @Value("${trial.legal.terms-url:}") private String termosUrl;
    @Value("${trial.legal.privacy-url:}") private String privacidadeUrl;
    @Value("${neritech.platform-admin.email:}") private String emailAdministradorPlataforma;

    /** A conta de teste é provisionada após a confirmação do e-mail. */
    @Transactional
    public TrialRegisterResponse registerTrial(TrialRegisterRequest request, String remoteAddress) {
        Cadastro cadastro = normalizarEValidar(request);
        if (!emailService.isPasswordResetConfigured() || (!cadastro.simplificado() && !smsCodigoService.isConfigured())
                || !documentoSegurancaService.isConfigured()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Cadastro indisponível até configurar e-mail, SMS e proteção de identidade.");
        }
        String email = cadastro.email();
        if (emailReservado(email) || usuarioRepository.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Não foi possível iniciar o cadastro. Confira os dados ou recupere sua conta.");
        }
        ElegibilidadeTesteService.Documentos documentos = new ElegibilidadeTesteService.Documentos(cadastro.cpf(), cadastro.cnpj());
        elegibilidadeTesteService.verificar(documentos);

        UUID id = UUID.randomUUID();
        String codigoEmail = codigo();
        String codigoCelular = codigo();
        String cpfHmac = cadastro.cpf() == null ? null : documentoSegurancaService.hmac("CPF_RESPONSAVEL", cadastro.cpf());
        String cnpjHmac = cadastro.cnpj() == null ? null : documentoSegurancaService.hmac("CNPJ_OFICINA", cadastro.cnpj());
        String ipHmac = documentoSegurancaService.hmac("IP", remoteAddress == null ? "unknown" : remoteAddress);
        jdbcTemplate.update("""
                INSERT INTO cadastros_trial_pendentes
                    (id, tipo_pessoa, nome_responsavel, cpf_responsavel_hmac, cpf_responsavel_cifrado,
                     cnpj_oficina_hmac, cnpj_oficina_cifrado, nome_oficina, email, email_normalizado,
                     telefone, celular, cep, senha_hash, plano_id, versao_termos, termos_aceitos_em,
                     privacidade_confirmada_em, codigo_email_hmac, codigo_email_expira_em,
                     codigo_celular_hmac, codigo_celular_expira_em, ip_hmac)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP,
                        CURRENT_TIMESTAMP, ?, CURRENT_TIMESTAMP + INTERVAL '15 minutes', ?,
                        CURRENT_TIMESTAMP + INTERVAL '15 minutes', ?)
                """, id, cadastro.tipo(), cadastro.nome(), cpfHmac, cadastro.cpf() == null ? null : documentoSegurancaService.cifrar(cadastro.cpf()), cnpjHmac,
                cadastro.cnpj() == null ? null : documentoSegurancaService.cifrar(cadastro.cnpj()), cadastro.oficina(), email, email,
                cadastro.telefone(), cadastro.celular(), cadastro.cep(), cadastro.simplificado() ? null : passwordEncoder.encode(request.getSenha()), cadastro.planoId(),
                versaoLegalVigente, documentoSegurancaService.hmac("OTP_EMAIL", id + ":" + codigoEmail),
                cadastro.simplificado() ? null : documentoSegurancaService.hmac("OTP_CELULAR", id + ":" + codigoCelular), ipHmac);

        // Não expor código em resposta ou log. A conta ainda não existe neste estágio.
        emailService.sendTrialVerificationCode(email, codigoEmail);
        if (!cadastro.simplificado()) smsCodigoService.enviar(cadastro.celular(), codigoCelular);
        return TrialRegisterResponse.builder().success(false).pendingId(id).email(email)
                .message("Cadastro iniciado. Confirme os contatos solicitados para ativar o teste.")
                .emailVerificado(false).celularVerificado(false).build();
    }

    /** Atualiza os dados do cadastro pendente e envia códigos novos sem descartar seu identificador. */
    @Transactional
    public TrialRegisterResponse atualizarCadastroPendente(UUID pendingId, TrialRegisterRequest request, String remoteAddress) {
        if (pendingId == null) throw new IllegalArgumentException("Cadastro pendente inválido.");
        Cadastro cadastro = normalizarEValidar(request);
        if (!emailService.isPasswordResetConfigured() || (!cadastro.simplificado() && !smsCodigoService.isConfigured())
                || !documentoSegurancaService.isConfigured()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Cadastro indisponível até configurar e-mail, SMS e proteção de identidade.");
        }
        Map<String, Object> atual = jdbcTemplate.queryForMap(
                "SELECT estado, criado_em, email_verificado_em FROM cadastros_trial_pendentes WHERE id = ? FOR UPDATE", pendingId);
        if (!"PENDENTE".equals(atual.get("estado")) || instante(atual.get("criado_em")) == null
                || instante(atual.get("criado_em")).isBefore(java.time.Instant.now().minus(java.time.Duration.ofHours(2)))) {
            throw new ResponseStatusException(HttpStatus.GONE, "Cadastro pendente expirado.");
        }
        if (atual.get("email_verificado_em") != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "O e-mail já foi confirmado. Conclua o cadastro.");
        }
        if (emailReservado(cadastro.email()) || usuarioRepository.existsByEmailIgnoreCase(cadastro.email())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Não foi possível atualizar o cadastro. Recupere sua conta.");
        }
        var documentos = new ElegibilidadeTesteService.Documentos(cadastro.cpf(), cadastro.cnpj());
        elegibilidadeTesteService.verificar(documentos);

        String codigoEmail = codigo();
        String codigoCelular = codigo();
        String cpfHmac = cadastro.cpf() == null ? null : documentoSegurancaService.hmac("CPF_RESPONSAVEL", cadastro.cpf());
        String cnpjHmac = cadastro.cnpj() == null ? null : documentoSegurancaService.hmac("CNPJ_OFICINA", cadastro.cnpj());
        String ipHmac = documentoSegurancaService.hmac("IP", remoteAddress == null ? "unknown" : remoteAddress);
        jdbcTemplate.update("""
                UPDATE cadastros_trial_pendentes SET tipo_pessoa = ?, nome_responsavel = ?,
                    cpf_responsavel_hmac = ?, cpf_responsavel_cifrado = ?, cnpj_oficina_hmac = ?,
                    cnpj_oficina_cifrado = ?, nome_oficina = ?, email = ?, email_normalizado = ?,
                    telefone = ?, celular = ?, cep = ?, senha_hash = ?, plano_id = ?, versao_termos = ?,
                    termos_aceitos_em = CURRENT_TIMESTAMP, privacidade_confirmada_em = CURRENT_TIMESTAMP,
                    codigo_email_hmac = ?, codigo_email_expira_em = CURRENT_TIMESTAMP + INTERVAL '15 minutes',
                    email_verificado_em = NULL, codigo_celular_hmac = ?,
                    codigo_celular_expira_em = CURRENT_TIMESTAMP + INTERVAL '15 minutes',
                    celular_verificado_em = NULL, tentativas_codigo = 0, ip_hmac = ?,
                    atualizado_em = CURRENT_TIMESTAMP
                WHERE id = ? AND estado = 'PENDENTE'
                """, cadastro.tipo(), cadastro.nome(), cpfHmac, cadastro.cpf() == null ? null : documentoSegurancaService.cifrar(cadastro.cpf()),
                cnpjHmac, cadastro.cnpj() == null ? null : documentoSegurancaService.cifrar(cadastro.cnpj()),
                cadastro.oficina(), cadastro.email(), cadastro.email(), cadastro.telefone(), cadastro.celular(),
                cadastro.cep(), cadastro.simplificado() ? null : passwordEncoder.encode(request.getSenha()), cadastro.planoId(), versaoLegalVigente,
                documentoSegurancaService.hmac("OTP_EMAIL", pendingId + ":" + codigoEmail),
                cadastro.simplificado() ? null : documentoSegurancaService.hmac("OTP_CELULAR", pendingId + ":" + codigoCelular), ipHmac, pendingId);
        emailService.sendTrialVerificationCode(cadastro.email(), codigoEmail);
        if (!cadastro.simplificado()) smsCodigoService.enviar(cadastro.celular(), codigoCelular);
        return TrialRegisterResponse.builder().success(false).pendingId(pendingId).email(cadastro.email())
                .message("Cadastro atualizado. Confirme novamente os contatos solicitados.")
                .emailVerificado(false).celularVerificado(false).build();
    }

    @Transactional
    public TrialRegisterResponse verificarCodigo(UUID pendingId, String canal, String codigo) {
        if (pendingId == null || codigo == null || !codigo.matches("[0-9]{6}")) {
            throw new IllegalArgumentException("Código inválido ou expirado.");
        }
        String campoHash = "EMAIL".equals(canal) ? "codigo_email_hmac" : "codigo_celular_hmac";
        String campoExpira = "EMAIL".equals(canal) ? "codigo_email_expira_em" : "codigo_celular_expira_em";
        String campoVerificado = "EMAIL".equals(canal) ? "email_verificado_em" : "celular_verificado_em";
        if (!"EMAIL".equals(canal) && !"CELULAR".equals(canal)) throw new IllegalArgumentException("Canal inválido.");
        Map<String, Object> row = jdbcTemplate.queryForMap(
                "SELECT * FROM cadastros_trial_pendentes WHERE id = ? FOR UPDATE", pendingId);
        if (!"PENDENTE".equals(row.get("estado"))) throw new ResponseStatusException(HttpStatus.GONE, "Cadastro pendente expirado.");
        if (row.get(campoVerificado) != null) return estadoVerificacao(pendingId, true);
        int tentativas = ((Number) row.get("tentativas_codigo")).intValue();
        if (tentativas >= 10) {
            jdbcTemplate.update("UPDATE cadastros_trial_pendentes SET estado = 'EXPIRADO', atualizado_em = CURRENT_TIMESTAMP WHERE id = ?", pendingId);
            return TrialRegisterResponse.builder().success(false).pendingId(pendingId).message("Cadastro expirado. Inicie novamente.").build();
        }
        Object expira = row.get(campoExpira);
        java.time.Instant expiracao = instante(expira);
        boolean aindaValido = expiracao != null && expiracao.isAfter(java.time.Instant.now());
        String salvo = row.get(campoHash) == null ? "" : row.get(campoHash).toString().trim();
        String fornecido = documentoSegurancaService.hmac("OTP_" + canal, pendingId + ":" + codigo);
        boolean confere = MessageDigest.isEqual(salvo.getBytes(java.nio.charset.StandardCharsets.US_ASCII),
                fornecido.getBytes(java.nio.charset.StandardCharsets.US_ASCII));
        if (!aindaValido || !confere) {
            int atualizadas = tentativas + 1;
            jdbcTemplate.update("UPDATE cadastros_trial_pendentes SET tentativas_codigo = ?, estado = ?, atualizado_em = CURRENT_TIMESTAMP WHERE id = ?",
                    atualizadas, atualizadas >= 10 ? "EXPIRADO" : "PENDENTE", pendingId);
            return TrialRegisterResponse.builder().success(false).pendingId(pendingId)
                    .message("Código inválido ou expirado.").build();
        }
        jdbcTemplate.update("""
                UPDATE cadastros_trial_pendentes SET %s = NULL, %s = NULL,
                    %s = CURRENT_TIMESTAMP, tentativas_codigo = tentativas_codigo + 1,
                    atualizado_em = CURRENT_TIMESTAMP WHERE id = ?
                """.formatted(campoHash, campoExpira, campoVerificado), pendingId);
        return estadoVerificacao(pendingId, true);
    }

    @Transactional
    public TrialRegisterResponse concluirCadastro(UUID pendingId) {
        if (pendingId == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe o cadastro pendente.");
        var registros = jdbcTemplate.queryForList(
                "SELECT * FROM cadastros_trial_pendentes WHERE id = ? FOR UPDATE", pendingId);
        if (registros.isEmpty()) {
            Boolean concluido = jdbcTemplate.queryForObject("""
                    SELECT EXISTS (
                        SELECT 1 FROM empresa e JOIN assinaturas_empresas a ON a.empresa_id = e.id
                        WHERE e.chave_stripe_ref = ? AND a.stripe_subscription_id IS NOT NULL
                    )
                    """, Boolean.class, pendingId);
            if (Boolean.TRUE.equals(concluido)) {
                return TrialRegisterResponse.builder().success(true)
                        .message("Teste já cadastrado. Consulte seu e-mail ou use a recuperação de senha.").build();
            }
            throw new ResponseStatusException(HttpStatus.GONE, "Cadastro pendente expirado.");
        }
        Map<String, Object> row = registros.getFirst();
        if (!"PENDENTE".equals(row.get("estado"))) throw new ResponseStatusException(HttpStatus.GONE, "Cadastro pendente expirado.");
        String senhaHash = (String) row.get("senha_hash");
        if (row.get("email_verificado_em") == null || (senhaHash != null && row.get("celular_verificado_em") == null)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Confirme os contatos solicitados antes de concluir.");
        }
        java.time.Instant criado = instante(row.get("criado_em"));
        if (criado == null || criado.isBefore(java.time.Instant.now().minus(java.time.Duration.ofHours(2)))) {
            jdbcTemplate.update("UPDATE cadastros_trial_pendentes SET estado = 'EXPIRADO' WHERE id = ?", pendingId);
            throw new ResponseStatusException(HttpStatus.GONE, "Cadastro pendente expirado.");
        }
        String cpf = row.get("cpf_responsavel_cifrado") == null ? null : descriptografarDocumento(row.get("cpf_responsavel_cifrado"));
        String cnpj = row.get("cnpj_oficina_cifrado") == null ? null : descriptografarDocumento(row.get("cnpj_oficina_cifrado"));
        String email = row.get("email_normalizado").toString();
        if (emailReservado(email) || usuarioRepository.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Não foi possível concluir o cadastro. Recupere sua conta.");
        }
        TrialRegisterRequest request = new TrialRegisterRequest();
        request.setTipoPessoa(row.get("tipo_pessoa").toString());
        request.setNomeCompleto(row.get("nome_responsavel").toString());
        request.setNomeEmpresa(row.get("nome_oficina").toString());
        request.setEmail(email);
        request.setTelefone(row.get("telefone").toString());
        request.setCelular(row.get("celular").toString());
        request.setCep((String) row.get("cep"));
        request.setCpfResponsavel(cpf);
        request.setCnpjOficina(cnpj);
        request.setPlanoId(((Number) row.get("plano_id")).longValue());
        request.setVersaoLegal(row.get("versao_termos").toString());
        var documentos = new ElegibilidadeTesteService.Documentos(cpf, cnpj);
        elegibilidadeTesteService.verificar(documentos);
        TrialRegisterResponse response = criarContaVerificada(request, documentos,
                senhaHash, email, pendingId);
        jdbcTemplate.update("DELETE FROM cadastros_trial_pendentes WHERE id = ?", pendingId);
        return response;
    }

    private boolean emailReservado(String email) {
        return emailAdministradorPlataforma != null && email.equalsIgnoreCase(emailAdministradorPlataforma.trim());
    }

    private TrialRegisterResponse criarContaVerificada(TrialRegisterRequest request,
            ElegibilidadeTesteService.Documentos documentos, String senhaHash, String email, UUID pendingId) {
        boolean simplificado = senhaHash == null;
        String tipoPessoa = request.getTipoPessoa();
        String celular = request.getCelular().replaceAll("\\D", "");
        String telefone = request.getTelefone().replaceAll("\\D", "");
        Empresa empresa = new Empresa();
        if (simplificado) empresa.setChaveStripeRef(pendingId);
        if (!simplificado) empresa.setRazaoSocial(request.getNomeEmpresa());
        empresa.setNomeFantasia(request.getNomeEmpresa());
        empresa.setEmail(email);
        empresa.setTelefone(telefone);
        if (celular.length() == 11) empresa.setCelularResponsavel(celular);
        empresa.setDataAbertura(LocalDate.now());
        empresa.setSegmento(request.getSegmento());
        empresa.setTipoPessoa(tipoPessoa);
        empresa.setCnpj("PJ".equals(tipoPessoa) ? documentos.cnpjOficina() : documentos.cpfResponsavel());
        empresa.setCepCadastro(request.getCep());
        Empresa savedEmpresa = empresaService.createTrial(empresa, request.getPlanoId());

        GrupoUsuario grupoAdmin = GrupoUsuario.builder().empresaId(savedEmpresa.getId())
                .descricao("ADMINISTRADOR").sistema(true).ativo(true).build();
        GrupoUsuario grupoSalvo = grupoUsuarioRepository.saveAndFlush(grupoAdmin);
        grupoUsuarioService.concederTodasAsPermissoes(grupoSalvo.getId(), savedEmpresa.getId());

        Usuario usuario = Usuario.builder().empresaId(savedEmpresa.getId())
                .nomeCompleto(request.getNomeCompleto()).email(email)
                .login("trial-" + UUID.randomUUID())
                .senha(simplificado ? passwordEncoder.encode(UUID.randomUUID().toString()) : senhaHash)
                .deveTrocarSenha(simplificado)
                .ativo(true).bloqueado(false).grupo(grupoSalvo).build();
        Usuario savedUsuario = usuarioRepository.saveAndFlush(usuario);

        Funcionario funcionario = new Funcionario();
        funcionario.setEmpresaId(savedEmpresa.getId());
        funcionario.setUsuarioId(savedUsuario.getId());
        funcionario.setNomeCompleto(request.getNomeCompleto());
        funcionario.setMatricula("adm-01");
        funcionario.setDataAdmissao(LocalDate.now());
        funcionario.setStatus(StatusFuncionario.ATIVO);
        funcionario.setCpf(documentos.cpfResponsavel());
        funcionarioRepository.saveAndFlush(funcionario);
        if (simplificado) registrarContato(funcionario, email, telefone);
        elegibilidadeTesteService.registrarConcessao(documentos, savedEmpresa.getId(), savedUsuario.getId());
        jdbcTemplate.update("""
                INSERT INTO trial_aceites_legais (empresa_id, usuario_id, versao, celular, aceito_em, privacidade_confirmada_em)
                VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """, savedEmpresa.getId(), savedUsuario.getId(), request.getVersaoLegal(), celular);

        String tokenAtivacao = simplificado
                ? authService.emitirTokenDefinicaoSenha(savedUsuario, LocalDateTime.now().plusHours(48)) : null;
        var periodo = simplificado ? stripeTrial.iniciar(savedEmpresa, request.getPlanoId()) : null;
        var resposta = TrialRegisterResponse.builder().success(true)
                .message(simplificado ? "Teste iniciado. Confira o link para definir sua senha no e-mail."
                        : "Cadastro confirmado. Acesse com seu e-mail e a senha definida.")
                .email(email).emailVerificado(true).celularVerificado(!simplificado).build();
        if (emailService.isPasswordResetConfigured()) {
            String nome = request.getNomeCompleto();
            String oficina = request.getNomeEmpresa();
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCommit() {
                    try {
                        if (simplificado) emailService.sendTrialActivation(email, nome, oficina,
                                periodo.plano(), periodo.inicio().toLocalDate(), periodo.fim().toLocalDate(), tokenAtivacao);
                        else emailService.sendTrialWelcome(email, nome, oficina);
                    } catch (Exception failure) {
                        resposta.setMessage("Teste iniciado. O envio do acesso falhou. Use a recuperação de senha na tela de login.");
                        log.warn("Trial welcome delivery unavailable after account commit");
                    }
                }
            });
        }
        return resposta;
    }

    private void registrarContato(Funcionario funcionario, String email, String telefone) {
        Long contatoId = jdbcTemplate.queryForObject("""
                INSERT INTO rh_funcionario_contatos (empresa_id, funcionario_id, nome, principal)
                VALUES (?, ?, ?, true) RETURNING id
                """, Long.class, funcionario.getEmpresaId(), funcionario.getId(), funcionario.getNomeCompleto());
        jdbcTemplate.update("""
                INSERT INTO rh_funcionario_contato_meios (contato_id, tipo, valor)
                VALUES (?, 'EMAIL', ?), (?, ?, ?)
                """, contatoId, email, contatoId, telefone.length() == 11 ? "CELULAR" : "TELEFONE", telefone);
    }

    private TrialRegisterResponse estadoVerificacao(UUID id, boolean sucesso) {
        Map<String, Object> row = jdbcTemplate.queryForMap(
                "SELECT email, email_verificado_em, celular_verificado_em FROM cadastros_trial_pendentes WHERE id = ?", id);
        return TrialRegisterResponse.builder().success(sucesso).pendingId(id).email(row.get("email").toString())
                .message("Verificação registrada.").emailVerificado(row.get("email_verificado_em") != null)
                .celularVerificado(row.get("celular_verificado_em") != null).build();
    }

    private Cadastro normalizarEValidar(TrialRegisterRequest request) {
        if (request == null) throw new IllegalArgumentException("Confira os dados do cadastro.");
        validarDisponibilidadeLegal(request.getVersaoLegal());
        if (!request.isAceiteLegal()) {
            throw new IllegalArgumentException("O aceite dos termos e ciência da privacidade são obrigatórios.");
        }
        if (request.getCnpjOuCpf() != null && !request.getCnpjOuCpf().isBlank()) return cadastroSimplificado(request);
        String nome = request.getNomeCompleto() == null ? "" : request.getNomeCompleto().trim();
        String oficina = request.getNomeEmpresa() == null ? "" : request.getNomeEmpresa().trim();
        if (nome.length() < 5 || nome.length() > 160 || oficina.length() < 2 || oficina.length() > 255) {
            throw new IllegalArgumentException("Confira o nome do responsável e da oficina.");
        }
        String email = request.getEmail() == null ? "" : request.getEmail().trim().toLowerCase(Locale.ROOT);
        if (email.length() > 254 || !email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new IllegalArgumentException("Informe um e-mail válido.");
        }
        String tipo = request.getTipoPessoa() == null ? "" : request.getTipoPessoa().trim().toUpperCase(Locale.ROOT);
        if (!java.util.List.of("PF", "PJ").contains(tipo)) throw new IllegalArgumentException("Selecione pessoa física ou jurídica.");
        if (!com.neritech.saas.util.DocumentoValidator.isValidCpf(request.getCpfResponsavel())) {
            throw new IllegalArgumentException("CPF do responsável inválido.");
        }
        if ("PJ".equals(tipo) && !com.neritech.saas.util.DocumentoValidator.isValidCnpj(request.getCnpjOficina())) {
            throw new IllegalArgumentException("CNPJ da oficina inválido.");
        }
        if (request.getCnpjOficina() != null && !request.getCnpjOficina().isBlank() && !"PJ".equals(tipo)) {
            throw new IllegalArgumentException("Pessoa física não deve informar CNPJ da oficina.");
        }
        String cpf = normalizarDocumento(request.getCpfResponsavel());
        String cnpj = request.getCnpjOficina() == null || request.getCnpjOficina().isBlank()
                ? null : normalizarDocumento(request.getCnpjOficina());
        if ("PJ".equals(tipo) && cnpj == null) throw new IllegalArgumentException("Informe o CNPJ da oficina.");
        if (request.getCep() == null || !request.getCep().matches("[0-9.\\-\\s]{8,10}")) {
            throw new IllegalArgumentException("Informe um CEP válido.");
        }
        String cep = request.getCep().replaceAll("\\D", "");
        if (!cep.matches("[0-9]{8}")) throw new IllegalArgumentException("Informe um CEP válido com 8 dígitos.");
        if (request.getCelular() == null || !request.getCelular().matches("[0-9+() .\\-]{8,20}")
                || request.getTelefone() == null || !request.getTelefone().matches("[0-9+() .\\-]{8,20}")) {
            throw new IllegalArgumentException("Telefone ou celular inválido.");
        }
        String celular = request.getCelular().replaceAll("\\D", "");
        String telefone = request.getTelefone().replaceAll("\\D", "");
        if (!celular.matches("[1-9][0-9]9[0-9]{8}") || !telefone.matches("[1-9][0-9][0-9]{8,9}")) {
            throw new IllegalArgumentException("Telefone ou celular inválido.");
        }
        if (request.getSenha() == null || request.getSenha().length() < 12 || request.getSenha().length() > 128) {
            throw new IllegalArgumentException("A senha deve ter entre 12 e 128 caracteres.");
        }
        return new Cadastro(tipo, nome, oficina, email, cpf, cnpj, telefone, celular, cep, request.getPlanoId(), false);
    }

    private Cadastro cadastroSimplificado(TrialRegisterRequest request) {
        String nome = normalizarNome(request.getNomeCompleto());
        if (nome.length() < 5 || nome.length() > 160) throw new IllegalArgumentException("Informe o nome do responsável.");
        String oficina = normalizarNome(request.getNomeEmpresa());
        if (oficina.length() < 2 || oficina.length() > 255) throw new IllegalArgumentException("Informe o nome da oficina.");
        String email = com.neritech.saas.util.EmailEmpresaValidator.normalizarOpcional(request.getEmail(), 120);
        if (email == null) throw new IllegalArgumentException("Informe um e-mail válido.");
        String telefone = com.neritech.saas.util.TelefoneBrasilValidator.normalizar(request.getTelefone());
        if (telefone == null) throw new IllegalArgumentException("Informe um telefone com DDD.");
        String informado = request.getCnpjOuCpf();
        boolean cpf = com.neritech.saas.util.DocumentoValidator.isValidCpf(informado);
        if (!cpf && !com.neritech.saas.util.DocumentoValidator.isValidCnpj(informado)) {
            throw new IllegalArgumentException("Informe um CPF ou CNPJ válido.");
        }
        String documento = normalizarDocumento(informado);
        Long planoId = stripeTrial.planoConfigurado().orElseThrow(() -> new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE, "O plano do teste grátis não está disponível.")).getId();
        return new Cadastro(cpf ? "PF" : "PJ", nome, oficina, email,
                cpf ? documento : null, cpf ? null : documento, telefone, telefone, null, planoId, true);
    }

    private String normalizarNome(String valor) {
        return valor == null ? "" : valor.replaceAll("(?U)\\s+", " ").strip();
    }

    private void validarDisponibilidadeLegal(String versaoLegal) {
        if (versaoLegalVigente == null || versaoLegalVigente.isBlank()
                || termosUrl == null || !termosUrl.startsWith("https://")
                || privacidadeUrl == null || !privacidadeUrl.startsWith("https://")) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Cadastro indisponível até a publicação dos termos legais.");
        }
        if (!versaoLegalVigente.equals(versaoLegal)) throw new IllegalArgumentException("Os termos foram atualizados. Recarregue o formulário.");
    }

    private String normalizarDocumento(String valor) {
        return valor == null ? "" : valor.replaceAll("[^a-zA-Z0-9]", "").toUpperCase(Locale.ROOT);
    }

    private String descriptografarDocumento(Object valor) {
        // A rotina de decifragem pertence ao serviço de proteção para manter uma única gestão da chave.
        return documentoSegurancaService.decifrar(valor.toString());
    }

    private String codigo() { return String.format(Locale.ROOT, "%06d", RANDOM.nextInt(1_000_000)); }

    private java.time.Instant instante(Object value) {
        if (value instanceof java.sql.Timestamp timestamp) return timestamp.toInstant();
        if (value instanceof java.time.OffsetDateTime offset) return offset.toInstant();
        if (value instanceof java.time.ZonedDateTime zoned) return zoned.toInstant();
        if (value instanceof java.time.LocalDateTime local) return local.toInstant(java.time.ZoneOffset.UTC);
        return null;
    }

    private record Cadastro(String tipo, String nome, String oficina, String email, String cpf, String cnpj,
            String telefone, String celular, String cep, Long planoId, boolean simplificado) {}
}
