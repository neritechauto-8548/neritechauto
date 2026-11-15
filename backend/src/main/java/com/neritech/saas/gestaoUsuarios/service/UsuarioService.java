package com.neritech.saas.gestaoUsuarios.service;

import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.common.exception.ResourceNotFoundException;
import com.neritech.saas.gestaoUsuarios.dto.UsuarioRequest;
import com.neritech.saas.gestaoUsuarios.dto.OpcoesCadastroUsuario;
import com.neritech.saas.gestaoUsuarios.dto.UsuarioResponse;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.domain.GrupoUsuario;
import com.neritech.saas.empresa.repository.AssinaturaEmpresaRepository;
import com.neritech.saas.empresa.domain.AssinaturaEmpresa;
import com.neritech.saas.empresa.service.StripeService;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.Authentication;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;
import java.time.LocalDateTime;
import java.util.Locale;

@Service
@RequiredArgsConstructor
@Slf4j
public class UsuarioService {

    private final UsuarioRepository usuarioRepository;
    private final GrupoUsuarioRepository grupoUsuarioRepository;
    private final GrupoUsuarioService grupoUsuarioService;
    private final PasswordEncoder passwordEncoder;
    private final AssinaturaEmpresaRepository assinaturaEmpresaRepository;
    private final StripeService stripeService;
    private final EmpresaRepository empresaRepository;
    private final com.neritech.saas.gestaoUsuarios.repository.SessaoUsuarioRepository sessaoUsuarioRepository;
    private final com.neritech.saas.gestaoUsuarios.repository.TokenRecuperacaoSenhaRepository tokenRepository;
    private final com.neritech.saas.common.mail.EmailService emailService;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;
    private final com.fasterxml.jackson.databind.ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public List<UsuarioResponse> findAll() {
        Long empresaId = com.neritech.saas.common.tenancy.TenantContext.getCurrentTenant();
        if (empresaId == null) {
            return Collections.emptyList();
        }
        return usuarioRepository.findAllByEmpresaId(empresaId).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public org.springframework.data.domain.Page<UsuarioResponse> search(String query, Boolean ativo,
            org.springframework.data.domain.Pageable pageable) {
        Long empresaId = TenantAccess.requireCurrent();
        if (!java.util.List.of(20, 50, 100).contains(pageable.getPageSize())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY, "Paginação inválida");
        }
        // PostgreSQL infere um parâmetro String nulo usado em lower/concat como bytea.
        // A string vazia mantém a semântica de "sem filtro" por resultar em LIKE '%%'.
        String normalized = query == null || query.isBlank() ? "" : query.trim();
        return usuarioRepository.searchByTenant(empresaId, normalized, ativo, pageable).map(this::toResponse);
    }

    @Transactional
    public UsuarioResponse create(UsuarioRequest request) {
        return createInternal(request, false);
    }

    @Transactional(readOnly = true)
    public OpcoesCadastroUsuario listarOpcoesCadastro(Long usuarioId) {
        Long empresaId = TenantAccess.requireCurrent();
        if (usuarioId != null) {
            Usuario usuario = usuarioRepository.findByIdAndEmpresaId(usuarioId, empresaId)
                    .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado"));
            validarAlteracaoDeUsuario(usuario);
        }
        var grupos = grupoUsuarioRepository.findAllByEmpresaId(empresaId).stream()
                .filter(grupo -> Boolean.TRUE.equals(grupo.getAtivo()))
                .filter(grupo -> callerIsAdmin() || (!grupo.administradorDoSistema()
                        && grupoUsuarioService.podeDelegar(grupoUsuarioService.permissoesAtivas(grupo.getId(), empresaId))))
                .map(grupo -> new OpcoesCadastroUsuario.Grupo(grupo.getId(), grupo.getDescricao()))
                .sorted(java.util.Comparator.comparing(OpcoesCadastroUsuario.Grupo::nome, String.CASE_INSENSITIVE_ORDER))
                .toList();
        var funcionarios = jdbc.query("""
                select id, nome_completo from funcionarios
                where empresa_id = ? and status = 'ATIVO'
                  and (usuario_id is null or usuario_id = ?)
                order by nome_completo, id
                """, (rs, linha) -> new OpcoesCadastroUsuario.Funcionario(rs.getLong(1), rs.getString(2)),
                empresaId, usuarioId);
        return new OpcoesCadastroUsuario(grupos, funcionarios);
    }

    @Transactional
    public UsuarioResponse invite(UsuarioRequest request) {
        if (!emailService.isPasswordResetConfigured()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,
                    "Envio de convites temporariamente indisponível");
        }
        UsuarioResponse response = createInternal(request, true);
        Usuario usuario = usuarioRepository.findByIdAndEmpresaId(response.getId(), TenantAccess.requireCurrent())
                .orElseThrow();
        byte[] random = new byte[32];
        new java.security.SecureRandom().nextBytes(random);
        String rawToken = java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(random);
        LocalDateTime expires = LocalDateTime.now().plusHours(48);
        tokenRepository.saveAndFlush(com.neritech.saas.gestaoUsuarios.domain.TokenRecuperacaoSenha.builder()
                .token(hashToken(rawToken)).usuario(usuario).dataExpiracao(expires).build());
        emailService.sendUserInvitationLink(usuario.getEmail(), usuario.getNomeCompleto(), rawToken);
        response.setConviteTokenExpira(expires);
        audit(usuario, "CONVITE", java.util.Map.of("convite", "enviado"));
        return response;
    }

    private UsuarioResponse createInternal(UsuarioRequest request, boolean invitation) {
        Long empresaId = TenantAccess.requireCurrent();
        String email = normalizeEmail(request.getEmail());
        String login = obterLogin(request.getLogin());
        if (usuarioRepository.existsByEmailIgnoreCaseAndEmpresaId(email, empresaId)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT, "E-mail já cadastrado nesta empresa");
        }
        if (usuarioRepository.existsByLoginIgnoreCaseAndEmpresaId(login, empresaId)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT, "Login já cadastrado nesta empresa");
        }
        if (!invitation && (request.getSenha() == null || request.getSenha().isBlank())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY, "Senha é obrigatória no cadastro direto");
        }
        if (!invitation && request.getSenha().length() < 8) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY, "Senha deve ter pelo menos 8 caracteres");
        }
        String secret = invitation ? java.util.UUID.randomUUID() + "-" + java.util.UUID.randomUUID() : request.getSenha();

        Usuario usuario = Usuario.builder()
                .nomeCompleto(request.getNomeCompleto().trim())
                .login(login)
                .email(email)
                .senha(passwordEncoder.encode(secret))
                .ativo(request.isAtivo())
                .bloqueado(request.isBloqueado())
                .deveTrocarSenha(invitation)
                .build();

        com.neritech.saas.gestaoUsuarios.domain.PerfilUsuario perfil = new com.neritech.saas.gestaoUsuarios.domain.PerfilUsuario();
        perfil.setUsuario(usuario);
        perfil.setEmpresaId(com.neritech.saas.common.tenancy.TenantContext.getCurrentTenant());
        perfil.setPreferencias(request.getPreferencias());
        perfil.setCargo(request.getCargo());
        perfil.setDepartamento(request.getDepartamento());
        perfil.setTelefone(request.getTelefone());
        usuario.setPerfil(perfil);

        usuario.setGrupo(obterGrupoSolicitado(request, empresaId));

        usuario = usuarioRepository.save(usuario);
        vincularFuncionario(usuario, request.getFuncionarioId());
        java.util.Map<String, Object> valoresAuditoria = new java.util.LinkedHashMap<>();
        valoresAuditoria.put("login", login);
        valoresAuditoria.put("email", email);
        valoresAuditoria.put("ativo", usuario.getAtivo());
        valoresAuditoria.put("grupoId", grupoId(usuario));
        if (request.getFuncionarioId() != null) valoresAuditoria.put("funcionarioId", request.getFuncionarioId());
        audit(usuario, "INSERT", valoresAuditoria);
        return toResponse(usuario);
    }

    @Transactional(readOnly = true)
    public UsuarioResponse findById(Long id) {
        Long empresaId = com.neritech.saas.common.tenancy.TenantContext.getCurrentTenant();
        return usuarioRepository.findByIdAndEmpresaId(id, empresaId)
                .map(this::toResponse)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado"));
    }

    @Transactional
    public UsuarioResponse update(Long id, UsuarioRequest request) {
        Long empresaId = TenantAccess.requireCurrent();
        Usuario usuario = usuarioRepository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado"));
        validarAlteracaoDeUsuario(usuario);

        if (request.getVersao() != null && !java.util.Objects.equals(request.getVersao(), usuario.getVersao())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT, "Usuário foi alterado; recarregue antes de salvar");
        }
        String normalizedEmail = normalizeEmail(request.getEmail());
        String normalizedLogin = request.getLogin() == null || request.getLogin().isBlank()
                ? usuario.getLogin() : normalizeLogin(request.getLogin());
        usuarioRepository.findByEmailIgnoreCaseAndEmpresaId(normalizedEmail, empresaId)
                .filter(other -> !other.getId().equals(id))
                .ifPresent(other -> { throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.CONFLICT, "E-mail já cadastrado nesta empresa"); });
        usuarioRepository.findByLoginIgnoreCaseAndEmpresaId(normalizedLogin, empresaId)
                .filter(other -> !other.getId().equals(id))
                .ifPresent(other -> { throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.CONFLICT, "Login já cadastrado nesta empresa"); });
        boolean wasEnabled = Boolean.TRUE.equals(usuario.getAtivo()) && !Boolean.TRUE.equals(usuario.getBloqueado());
        boolean wasAdmin = containsAdminRole(usuario.getGrupo());
        Long grupoAnterior = usuario.getGrupo() == null ? null : usuario.getGrupo().getId();
        if (wasAdmin && (!request.isAtivo() || request.isBloqueado()
                || !requestedAdmin(request.getGrupoId(), empresaId)) && isLastActiveAdmin(empresaId)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT, "Não é possível remover ou bloquear o último administrador");
        }
        usuario.setNomeCompleto(request.getNomeCompleto().trim());
        usuario.setLogin(normalizedLogin);
        usuario.setEmail(normalizedEmail);
        usuario.setAtivo(request.isAtivo());
        usuario.setBloqueado(request.isBloqueado());
        usuario.setDataBloqueio(request.isBloqueado() ? LocalDateTime.now() : null);
        
        if (request.getSenha() != null && !request.getSenha().isEmpty()) {
            if (request.getSenha().length() < 8) {
                throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY, "Senha deve ter pelo menos 8 caracteres");
            }
            usuario.setSenha(passwordEncoder.encode(request.getSenha()));
        }

        if (usuario.getPerfil() == null) {
            com.neritech.saas.gestaoUsuarios.domain.PerfilUsuario perfil = new com.neritech.saas.gestaoUsuarios.domain.PerfilUsuario();
            perfil.setUsuario(usuario);
            perfil.setEmpresaId(empresaId);
            usuario.setPerfil(perfil);
        }
        usuario.getPerfil().setPreferencias(request.getPreferencias());
        usuario.getPerfil().setCargo(request.getCargo());
        usuario.getPerfil().setDepartamento(request.getDepartamento());
        usuario.getPerfil().setTelefone(request.getTelefone());

        usuario.setGrupo(obterGrupoSolicitado(request, empresaId));

        usuario = usuarioRepository.save(usuario);
        vincularFuncionario(usuario, request.getFuncionarioId());
        boolean enabled = Boolean.TRUE.equals(usuario.getAtivo()) && !Boolean.TRUE.equals(usuario.getBloqueado());
        Long grupoAtual = usuario.getGrupo() == null ? null : usuario.getGrupo().getId();
        if ((wasEnabled && !enabled) || !java.util.Objects.equals(grupoAnterior, grupoAtual)) revokeSessions(usuario.getId());
        java.util.Map<String, Object> valoresAuditoria = new java.util.LinkedHashMap<>();
        valoresAuditoria.put("login", normalizedLogin);
        valoresAuditoria.put("email", normalizedEmail);
        valoresAuditoria.put("ativo", usuario.getAtivo());
        valoresAuditoria.put("bloqueado", usuario.getBloqueado());
        valoresAuditoria.put("grupoId", grupoId(usuario));
        Long funcionarioAtual = funcionarioId(usuario);
        if (funcionarioAtual != null) valoresAuditoria.put("funcionarioId", funcionarioAtual);
        audit(usuario, "UPDATE", valoresAuditoria);
        return toResponse(usuario);
    }

    private GrupoUsuario obterGrupoSolicitado(UsuarioRequest pedido, Long empresaId) {
        Long grupoId = pedido.getGrupoId();
        if (grupoId == null) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY,
                    "Selecione um grupo de usuário");
        }
        GrupoUsuario grupo = grupoUsuarioService.obterGrupoParaAlteracao(grupoId, empresaId);
        if (!Boolean.TRUE.equals(grupo.getAtivo())) {
            throw new ResourceNotFoundException("Grupo de usuário não encontrado ou inativo");
        }
        // Atribuir ROLE_ADMIN (direta ou por alias) exige um ADMIN autenticado,
        // mesmo quando o solicitante possui GERAL_CONFIG_SISTEMA.
        if (containsAdminRole(grupo) && !callerIsAdmin()) {
            throw new AccessDeniedException("Somente administradores podem conceder funções administrativas");
        }
        if (!callerIsAdmin()) {
            grupoUsuarioService.validarDelegacao(grupoUsuarioService.permissoesAtivas(grupoId, empresaId));
        }
        return grupo;
    }

    private boolean containsAdminRole(GrupoUsuario grupo) {
        return grupo != null && grupo.administradorDoSistema();
    }

    private boolean callerIsAdmin() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.isAuthenticated() && auth.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));
    }

    private void validarAlteracaoDeUsuario(Usuario usuario) {
        if (callerIsAdmin()) return;
        if (containsAdminRole(usuario.getGrupo())) {
            throw new AccessDeniedException("Somente administradores podem alterar contas administrativas");
        }
        grupoUsuarioService.validarDelegacao(obterPermissoesUsuario(usuario));
    }

    @Transactional
    public void delete(Long id) {
        Long empresaId = TenantAccess.requireCurrent();
        Usuario usuario = usuarioRepository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado"));
        validarAlteracaoDeUsuario(usuario);
        if (containsAdminRole(usuario.getGrupo()) && isLastActiveAdmin(empresaId)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT, "Não é possível inativar o último administrador");
        }
        usuario.setAtivo(false);
        usuarioRepository.save(usuario);
        revokeSessions(usuario.getId());
        audit(usuario, "UPDATE", java.util.Map.of("ativo", false));
    }

    @Transactional(readOnly = true)
    public UsuarioResponse getCurrentUser() {
        log.info("Starting getCurrentUser profile load");
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new UsernameNotFoundException("Usuário não autenticado");
        }
        
        String email = authentication.getName();
        Long empresaId = TenantAccess.requireCurrent();
        Usuario usuario = usuarioRepository.findByEmailIgnoreCaseAndEmpresaId(email, empresaId)
                .orElseThrow(() -> new UsernameNotFoundException("Usuário não encontrado: " + email));
        
        UsuarioResponse response = toResponse(usuario);
        log.info("Profile load completed for user: {}", email);
        return response;
    }

    @Transactional
    public UsuarioResponse atualizarMeuTema(String tema) {
        if (!java.util.Set.of("light", "dark", "auto").contains(tema)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY, "Tema inválido");
        }
        Authentication autenticacao = SecurityContextHolder.getContext().getAuthentication();
        if (autenticacao == null || !autenticacao.isAuthenticated()) {
            throw new AccessDeniedException("Sessão não autenticada");
        }
        Long empresaId = TenantAccess.requireCurrent();
        Usuario usuario = usuarioRepository.findByEmailIgnoreCaseAndEmpresaId(autenticacao.getName(), empresaId)
                .orElseThrow(() -> new AccessDeniedException("Usuário autenticado não encontrado nesta empresa"));

        com.neritech.saas.gestaoUsuarios.domain.PerfilUsuario perfil = usuario.getPerfil();
        if (perfil == null) {
            perfil = new com.neritech.saas.gestaoUsuarios.domain.PerfilUsuario();
            perfil.setUsuario(usuario);
            perfil.setEmpresaId(empresaId);
            usuario.setPerfil(perfil);
        }
        java.util.Map<String, Object> preferencias = perfil.getPreferencias() == null
                ? new java.util.HashMap<>() : new java.util.HashMap<>(perfil.getPreferencias());
        preferencias.put("theme", tema);
        perfil.setPreferencias(preferencias);
        Usuario salvo = usuarioRepository.save(usuario);
        audit(salvo, "UPDATE", java.util.Map.of("theme", tema));
        return toResponse(salvo);
    }

    @Transactional
    public UsuarioResponse atualizarMeuEmail(String email, String senhaAtual) {
        Long empresaId = TenantAccess.requireCurrent();
        Authentication autenticacao = SecurityContextHolder.getContext().getAuthentication();
        if (autenticacao == null || !autenticacao.isAuthenticated()) throw new AccessDeniedException("Sessão não autenticada");
        Usuario usuario = usuarioRepository.findByEmailIgnoreCaseAndEmpresaId(autenticacao.getName(), empresaId)
                .orElseThrow(() -> new AccessDeniedException("Usuário autenticado não encontrado nesta empresa"));
        if (!passwordEncoder.matches(senhaAtual, usuario.getSenha())) throw new AccessDeniedException("Senha atual incorreta");
        String emailNormalizado = normalizeEmail(email);
        usuarioRepository.findByEmailIgnoreCaseAndEmpresaId(emailNormalizado, empresaId)
                .filter(outro -> !outro.getId().equals(usuario.getId()))
                .ifPresent(outro -> { throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.CONFLICT, "E-mail já cadastrado nesta empresa"); });
        usuario.setEmail(emailNormalizado);
        Usuario salvo = usuarioRepository.save(usuario);
        audit(salvo, "UPDATE", java.util.Map.of("email", emailNormalizado));
        return toResponse(salvo);
    }

    private java.util.Set<String> obterPermissoesUsuario(Usuario usuario) {
        return usuario.getGrupo() == null ? java.util.Set.of()
                : grupoUsuarioService.permissoesAtivas(usuario.getGrupo().getId(), usuario.getEmpresaId());
    }

    private Long grupoId(Usuario usuario) { return usuario.getGrupo() == null ? null : usuario.getGrupo().getId(); }
    private String grupoNome(Usuario usuario) { return usuario.getGrupo() == null ? null : usuario.getGrupo().getDescricao(); }

    private UsuarioResponse toResponse(Usuario usuario) {
        Long empresaId = usuario.getEmpresaId();
        boolean assinaturaAtiva = false;
        String stripeUrl = null;
        Integer planoNivel = 1;

        if (empresaId != null) {
            java.util.Optional<AssinaturaEmpresa> assinaturaOpt = assinaturaEmpresaRepository
                .findFirstByEmpresaIdOrderByDataFimDesc(empresaId);
            
            if (assinaturaOpt.isPresent()) {
                AssinaturaEmpresa assinatura = assinaturaOpt.get();
                com.neritech.saas.empresa.domain.enums.StatusAssinatura status = assinatura.getStatus();
                
                // Validação de período de graça (Grace Period)
                if (status == com.neritech.saas.empresa.domain.enums.StatusAssinatura.ATRASADO && 
                    assinatura.getGracePeriodEndsAt() != null && 
                    assinatura.getGracePeriodEndsAt().isBefore(java.time.LocalDateTime.now())) {
                    status = com.neritech.saas.empresa.domain.enums.StatusAssinatura.SUSPENSO;
                }

                if (status == com.neritech.saas.empresa.domain.enums.StatusAssinatura.TESTE) {
                    if (com.neritech.saas.trial.service.TrialPolicy.isExpired(assinatura)) {
                        status = com.neritech.saas.empresa.domain.enums.StatusAssinatura.INATIVO;
                    }
                }

                // Validação de assinatura ativa/liberada
                if (status != null) {
                    assinaturaAtiva = (status == com.neritech.saas.empresa.domain.enums.StatusAssinatura.ATIVO || 
                                       status == com.neritech.saas.empresa.domain.enums.StatusAssinatura.TESTE ||
                                       "ACTIVE".equals(status.name()) || 
                                       "TRIAL".equals(status.name()));
                } else {
                    assinaturaAtiva = false;
                }
                
                log.info("Empresa: {} - Status Assinatura: {} - Ativa: {}", empresaId, status, assinaturaAtiva);
                
                planoNivel = (assinatura.getPlano() != null) ? assinatura.getPlano().getNivel() : 1;
                
                UsuarioResponse response = UsuarioResponse.builder()
                        .id(usuario.getId())
                        .empresaId(empresaId)
                        .nomeCompleto(usuario.getNomeCompleto())
                        .login(usuario.getLogin())
                        .email(usuario.getEmail())
                        .ativo(usuario.getAtivo())
                        .bloqueado(usuario.getBloqueado())
                        .ultimoAcesso(usuario.getUltimoAcesso())
                        .conviteTokenExpira(inviteExpiry(usuario.getId()))
                        .versao(usuario.getVersao())
                        .cargo(usuario.getPerfil() != null ? usuario.getPerfil().getCargo() : null)
                        .departamento(usuario.getPerfil() != null ? usuario.getPerfil().getDepartamento() : null)
                        .telefone(usuario.getPerfil() != null ? usuario.getPerfil().getTelefone() : null)
                        .avatarUrl(usuario.getPerfil() != null ? usuario.getPerfil().getAvatarUrl() : null)
                        .preferencias(usuario.getPerfil() != null ? usuario.getPerfil().getPreferencias() : null)
                        .funcionarioId(funcionarioId(usuario))
                        .grupoId(grupoId(usuario))
                        .grupoNome(grupoNome(usuario))
                        .administrador(containsAdminRole(usuario.getGrupo()) && Boolean.TRUE.equals(usuario.getGrupo().getAtivo()))
                        .permissions(obterPermissoesUsuario(usuario))
                        .assinaturaAtiva(assinaturaAtiva)
                        .subscriptionStatus(status)
                        .planoNivel(planoNivel)
                        .build();

                if (!assinaturaAtiva && stripeService.isConfigured()) {
                    try {
                        String customerId = empresaRepository.findById(empresaId)
                            .map(e -> e.getStripeCustomerId())
                            .orElse(null);
                        
                        if (customerId != null) {
                            response.setStripeUrl(stripeService.createBillingPortalSession(customerId, "https://app.neritechauto.com.br/auth/login"));
                        }
                    } catch (Exception e) {
                        // Log error
                    }
                }
                return response;
            }
        }

        return UsuarioResponse.builder()
                .id(usuario.getId())
                .empresaId(empresaId)
                .nomeCompleto(usuario.getNomeCompleto())
                .login(usuario.getLogin())
                .email(usuario.getEmail())
                .ativo(usuario.getAtivo())
                .bloqueado(usuario.getBloqueado())
                .ultimoAcesso(usuario.getUltimoAcesso())
                .conviteTokenExpira(inviteExpiry(usuario.getId()))
                .versao(usuario.getVersao())
                .cargo(usuario.getPerfil() != null ? usuario.getPerfil().getCargo() : null)
                .departamento(usuario.getPerfil() != null ? usuario.getPerfil().getDepartamento() : null)
                .telefone(usuario.getPerfil() != null ? usuario.getPerfil().getTelefone() : null)
                .avatarUrl(usuario.getPerfil() != null ? usuario.getPerfil().getAvatarUrl() : null)
                .preferencias(usuario.getPerfil() != null ? usuario.getPerfil().getPreferencias() : null)
                .funcionarioId(funcionarioId(usuario))
                .grupoId(grupoId(usuario))
                .grupoNome(grupoNome(usuario))
                .administrador(containsAdminRole(usuario.getGrupo()) && Boolean.TRUE.equals(usuario.getGrupo().getAtivo()))
                .permissions(obterPermissoesUsuario(usuario))
                .planoNivel(planoNivel)
                .assinaturaAtiva(false)
                .subscriptionStatus(com.neritech.saas.empresa.domain.enums.StatusAssinatura.INATIVO)
                .stripeUrl(stripeUrl)
                .build();
    }

    private LocalDateTime inviteExpiry(Long usuarioId) {
        return tokenRepository.findFirstByUsuarioIdAndUsadoFalseOrderByDataExpiracaoDesc(usuarioId)
                .map(com.neritech.saas.gestaoUsuarios.domain.TokenRecuperacaoSenha::getDataExpiracao).orElse(null);
    }

    private void revokeSessions(Long usuarioId) {
        for (var session : sessaoUsuarioRepository.findByUsuarioIdAndAtivoTrue(usuarioId)) {
            session.setAtivo(false);
            sessaoUsuarioRepository.save(session);
        }
    }

    private boolean isLastActiveAdmin(Long empresaId) {
        return usuarioRepository.countActiveAdmins(empresaId) <= 1;
    }

    private boolean requestedAdmin(Long id, Long empresaId) {
        return id != null && grupoUsuarioRepository.findByIdAndEmpresaId(id, empresaId)
                .map(this::containsAdminRole).orElse(false);
    }

    private static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private static String normalizeLogin(String login) {
        return login == null ? "" : login.trim().toLowerCase(Locale.ROOT);
    }

    private static String obterLogin(String login) {
        if (login != null && !login.isBlank()) return normalizeLogin(login);
        return "usuario" + java.util.UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    }

    private void vincularFuncionario(Usuario usuario, Long funcionarioId) {
        if (funcionarioId == null) return;
        Long empresaId = TenantAccess.requireCurrent();
        Integer elegivel = jdbc.queryForObject("""
                select count(*) from funcionarios
                where id = ? and empresa_id = ? and status = 'ATIVO'
                and (usuario_id is null or usuario_id = ?)
                """, Integer.class, funcionarioId, empresaId, usuario.getId());
        if (elegivel == null || elegivel != 1) {
            throw new ResourceNotFoundException("Funcionário não encontrado, inativo ou já vinculado");
        }
        jdbc.update("update funcionarios set usuario_id = null where empresa_id = ? and usuario_id = ?",
                empresaId, usuario.getId());
        jdbc.update("update funcionarios set usuario_id = ? where empresa_id = ? and id = ?",
                usuario.getId(), empresaId, funcionarioId);
    }

    private Long funcionarioId(Usuario usuario) {
        return jdbc.query("select id from funcionarios where empresa_id = ? and usuario_id = ?",
                rs -> rs.next() ? rs.getLong("id") : null, usuario.getEmpresaId(), usuario.getId());
    }

    private static String hashToken(String token) {
        try {
            byte[] digest = java.security.MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(digest);
        } catch (java.security.NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 indisponível", ex);
        }
    }

    private void audit(Usuario usuario, String operation, java.util.Map<String, ?> values) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        Usuario actor = auth == null ? null : usuarioRepository
                .findByEmailIgnoreCaseAndEmpresaId(auth.getName(), usuario.getEmpresaId()).orElse(null);
        if (actor == null) throw new AccessDeniedException("Autor da alteração não pertence à empresa");
        try {
            jdbc.update("""
                    insert into logs_alteracoes (empresa_id, tabela_afetada, registro_id, operacao,
                    campos_alterados, valores_novos, usuario_responsavel, contexto_operacao, data_alteracao)
                    values (?, 'usuarios', ?, ?, ?, ?, ?, 'ADM-003', current_timestamp)
                    """, usuario.getEmpresaId(), usuario.getId(), "INSERT".equals(operation) ? "INSERT" : "UPDATE",
                    objectMapper.writeValueAsString(values.keySet()), objectMapper.writeValueAsString(values), actor.getId());
        } catch (com.fasterxml.jackson.core.JsonProcessingException ex) {
            throw new IllegalStateException("Falha ao auditar usuário", ex);
        }
    }

    @Transactional(readOnly = true)
    public org.springframework.data.domain.Page<com.neritech.saas.gestaoUsuarios.dto.UsuarioAlteracaoResponse> history(
            Long usuarioId, int page, int size) {
        Long empresaId = TenantAccess.requireCurrent();
        usuarioRepository.findByIdAndEmpresaId(usuarioId, empresaId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado"));
        if (page < 0 || !java.util.List.of(20, 50, 100).contains(size)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY, "Paginação inválida");
        }
        var pageable = org.springframework.data.domain.PageRequest.of(page, size);
        Long total = jdbc.queryForObject("select count(*) from logs_alteracoes where empresa_id=? and tabela_afetada='usuarios' and registro_id=? and contexto_operacao='ADM-003'",
                Long.class, empresaId, usuarioId);
        var content = jdbc.query("""
                select operacao, campos_alterados, valores_novos, usuario_responsavel, data_alteracao
                from logs_alteracoes where empresa_id=? and tabela_afetada='usuarios'
                and registro_id=? and contexto_operacao='ADM-003'
                order by data_alteracao desc, id desc limit ? offset ?
                """, (rs, row) -> new com.neritech.saas.gestaoUsuarios.dto.UsuarioAlteracaoResponse(
                rs.getString("operacao"), rs.getString("campos_alterados"), rs.getString("valores_novos"),
                rs.getLong("usuario_responsavel"), rs.getTimestamp("data_alteracao").toLocalDateTime()),
                empresaId, usuarioId, size, pageable.getOffset());
        return new org.springframework.data.domain.PageImpl<>(content, pageable, total == null ? 0 : total);
    }

    @Transactional(readOnly = true)
    public java.util.List<Object[]> findNomesCompletosByIdsAndEmpresaId(java.util.Collection<Long> ids, Long empresaId) {
        if (ids == null || ids.isEmpty()) {
            return java.util.Collections.emptyList();
        }
        return usuarioRepository.findNomesCompletosByIdsAndEmpresaId(ids, empresaId);
    }
}
