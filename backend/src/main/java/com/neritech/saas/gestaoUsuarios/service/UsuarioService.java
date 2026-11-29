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
    private final com.neritech.saas.gestaoUsuarios.repository.SessaoUsuarioRepository sessaoUsuarioRepository;
    private final com.neritech.saas.gestaoUsuarios.repository.TokenRecuperacaoSenhaRepository tokenRepository;
    private final com.neritech.saas.common.mail.EmailService emailService;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;
    private final com.fasterxml.jackson.databind.ObjectMapper objectMapper;
    private final AuthService authService;

    @org.springframework.beans.factory.annotation.Value("${neritech.platform-admin.email:}")
    private String emailAdministradorPlataforma;

    @Transactional(readOnly = true)
    public List<UsuarioResponse> findAll() {
        Long empresaId = com.neritech.saas.common.tenancy.TenantContext.getCurrentTenant();
        if (empresaId == null) {
            return Collections.emptyList();
        }
        return usuarioRepository.findAllByEmpresaId(empresaId).stream()
                .filter(usuario -> usuario.getDataExclusao() == null)
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public org.springframework.data.domain.Page<UsuarioResponse> search(String query, Boolean ativo, Long grupoId,
            org.springframework.data.domain.Pageable pageable) {
        Long empresaId = TenantAccess.requireCurrent();
        if (!java.util.List.of(20, 50, 100).contains(pageable.getPageSize())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY, "Paginação inválida");
        }
        String termo = query == null ? "" : query.trim();
        if (termo.length() > 255 || pageable.getSort().stream().anyMatch(ordem ->
                !java.util.Set.of("nomeCompleto", "email", "login", "ativo", "grupo.descricao").contains(ordem.getProperty()))) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY, "Pesquisa ou ordenação inválida");
        }
        String padrao = "%" + termo.replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
        var ordem = pageable.getSort().and(org.springframework.data.domain.Sort.by("id"));
        var pagina = org.springframework.data.domain.PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), ordem);
        var resultado = usuarioRepository.searchByTenant(empresaId, padrao, ativo, grupoId, pagina);
        var vinculos = new java.util.HashMap<Long, FuncionarioVinculado>();
        var convites = new java.util.HashMap<Long, LocalDateTime>();
        var ids = resultado.getContent().stream().map(Usuario::getId).toList();
        if (!ids.isEmpty()) {
            var consultas = new org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate(jdbc);
            var parametros = java.util.Map.of("empresa", empresaId, "ids", ids);
            consultas.query("""
                    select f.usuario_id, f.id, f.nome_completo, f.cargo_id, c.nome from funcionarios f
                    left join cargos c on c.id = f.cargo_id and c.empresa_id = f.empresa_id
                    where f.empresa_id = :empresa and f.usuario_id in (:ids)
                    """, parametros, rs -> {
                vinculos.put(rs.getLong(1), new FuncionarioVinculado(rs.getLong(2), rs.getString(3), rs.getObject(4, Long.class), rs.getString(5)));
            });
            consultas.query("""
                    select usuario_id, max(data_expiracao) from tokens_recuperacao_senha
                    where usuario_id in (:ids) and convite and not usado group by usuario_id
                    """, parametros, rs -> { convites.put(rs.getLong(1), rs.getObject(2, LocalDateTime.class)); });
        }
        return resultado.map(usuario -> {
            var resposta = resumoUsuario(usuario);
            preencherVinculo(resposta, vinculos.get(usuario.getId()));
            resposta.setConviteTokenExpira(convites.get(usuario.getId()));
            return resposta;
        });
    }

    @Transactional
    public UsuarioResponse create(UsuarioRequest request) {
        return createInternal(request, false);
    }

    @Transactional(readOnly = true)
    public OpcoesCadastroUsuario listarOpcoesCadastro(Long usuarioId) {
        Long empresaId = TenantAccess.requireCurrent();
        if (usuarioId != null) {
            Usuario usuario = buscarUsuario(usuarioId, empresaId);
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
                select f.id, f.nome_completo, c.nome from funcionarios f
                left join cargos c on c.id = f.cargo_id and c.empresa_id = f.empresa_id
                where f.empresa_id = ? and ((f.status = 'ATIVO' and f.usuario_id is null) or f.usuario_id = ?)
                order by f.nome_completo, f.id
                """, (rs, linha) -> new OpcoesCadastroUsuario.Funcionario(rs.getLong(1), rs.getString(2), rs.getString(3)),
                empresaId, usuarioId);
        return new OpcoesCadastroUsuario(grupos, funcionarios);
    }

    @Transactional
    public UsuarioResponse invite(UsuarioRequest request) {
        verificarEnvioEmail();
        UsuarioResponse response = createInternal(request, true);
        Usuario usuario = buscarUsuario(response.getId(), TenantAccess.requireCurrent());
        response.setConviteTokenExpira(enviarLink(usuario, true));
        return response;
    }

    private UsuarioResponse createInternal(UsuarioRequest request, boolean invitation) {
        Long empresaId = TenantAccess.requireCurrent();
        String email = normalizeEmail(request.getEmail());
        String login = obterLogin(request.getLogin());
        validarEmailAdministrativo(email, null);
        if (usuarioRepository.existsByEmailIgnoreCase(email)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT, "E-mail indisponível para cadastro");
        }
        if (usuarioRepository.existsByLoginIgnoreCaseAndEmpresaId(login, empresaId)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT, "Login já cadastrado nesta empresa");
        }
        if (!invitation) AuthService.validarNovaSenha(request.getSenha());
        String secret = invitation ? java.util.UUID.randomUUID().toString() : request.getSenha();

        Usuario usuario = Usuario.builder()
                .nomeCompleto(request.getNomeCompleto().trim())
                .empresaId(empresaId)
                .login(login)
                .email(email)
                .senha(passwordEncoder.encode(secret))
                .ativo(invitation || request.isAtivo())
                .bloqueado(!invitation && request.isBloqueado())
                .deveTrocarSenha(invitation)
                .convitePendente(invitation)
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

        usuario = usuarioRepository.saveAndFlush(usuario);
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
        return toResponse(buscarUsuario(id, TenantAccess.requireCurrent()));
    }

    @Transactional
    public UsuarioResponse update(Long id, UsuarioRequest request) {
        Long empresaId = TenantAccess.requireCurrent();
        bloquearAlteracoesDeAcesso(empresaId);
        Usuario usuario = buscarUsuario(id, empresaId);
        validarAlteracaoDeUsuario(usuario);
        Long autorId = autorDaAlteracao(empresaId);

        if (request.getVersao() == null || !java.util.Objects.equals(request.getVersao(), usuario.getVersao())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT, "Usuário foi alterado; recarregue antes de salvar");
        }
        String normalizedEmail = normalizeEmail(request.getEmail());
        validarEmailAdministrativo(normalizedEmail, usuario);
        String normalizedLogin = request.getLogin() == null || request.getLogin().isBlank()
                ? usuario.getLogin() : normalizeLogin(request.getLogin());
        usuarioRepository.findByEmailIgnoreCase(normalizedEmail)
                .filter(other -> !other.getId().equals(id))
                .ifPresent(other -> { throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.CONFLICT, "E-mail indisponível para cadastro"); });
        usuarioRepository.findByLoginIgnoreCaseAndEmpresaId(normalizedLogin, empresaId)
                .filter(other -> !other.getId().equals(id))
                .ifPresent(other -> { throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.CONFLICT, "Login já cadastrado nesta empresa"); });
        boolean wasEnabled = Boolean.TRUE.equals(usuario.getAtivo()) && !Boolean.TRUE.equals(usuario.getBloqueado());
        String emailAnterior = usuario.getEmail();
        Long grupoAnterior = usuario.getGrupo() == null ? null : usuario.getGrupo().getId();
        GrupoUsuario novoGrupo = obterGrupoSolicitado(request, empresaId);
        if (!request.isAtivo() || request.isBloqueado() || !containsAdminRole(novoGrupo)) protegerUltimoAdministrador(usuario);
        usuario.setNomeCompleto(request.getNomeCompleto().trim());
        usuario.setLogin(normalizedLogin);
        usuario.setEmail(normalizedEmail);
        usuario.setAtivo(request.isAtivo());
        usuario.setBloqueado(request.isBloqueado());
        usuario.setDataBloqueio(request.isBloqueado() ? LocalDateTime.now() : null);
        
        boolean senhaAlterada = request.getSenha() != null && !request.getSenha().isEmpty();
        if (senhaAlterada) {
            AuthService.validarNovaSenha(request.getSenha());
            usuario.setSenha(passwordEncoder.encode(request.getSenha()));
            usuario.setDeveTrocarSenha(false);
            usuario.setConvitePendente(false);
        }

        if (usuario.getPerfil() == null) {
            com.neritech.saas.gestaoUsuarios.domain.PerfilUsuario perfil = new com.neritech.saas.gestaoUsuarios.domain.PerfilUsuario();
            perfil.setUsuario(usuario);
            perfil.setEmpresaId(empresaId);
            usuario.setPerfil(perfil);
        }
        if (request.getPreferencias() != null) usuario.getPerfil().setPreferencias(request.getPreferencias());
        if (request.getCargo() != null) usuario.getPerfil().setCargo(request.getCargo());
        if (request.getDepartamento() != null) usuario.getPerfil().setDepartamento(request.getDepartamento());
        if (request.getTelefone() != null) usuario.getPerfil().setTelefone(request.getTelefone());

        usuario.setGrupo(novoGrupo);

        usuario.setDataAtualizacao(LocalDateTime.now());
        usuario = usuarioRepository.saveAndFlush(usuario);
        if (request.getFuncionarioId() != null) vincularFuncionario(usuario, request.getFuncionarioId());
        else if (request.isVinculoInformado()) desvincularFuncionario(usuario);
        boolean enabled = Boolean.TRUE.equals(usuario.getAtivo()) && !Boolean.TRUE.equals(usuario.getBloqueado());
        Long grupoAtual = usuario.getGrupo() == null ? null : usuario.getGrupo().getId();
        boolean credenciaisAlteradas = senhaAlterada || !emailAnterior.equals(normalizedEmail);
        if ((wasEnabled && !enabled) || credenciaisAlteradas || !java.util.Objects.equals(grupoAnterior, grupoAtual)) {
            revokeSessions(usuario.getId());
            invalidarLinks(usuario.getId());
        }
        java.util.Map<String, Object> valoresAuditoria = new java.util.LinkedHashMap<>();
        valoresAuditoria.put("login", normalizedLogin);
        valoresAuditoria.put("email", normalizedEmail);
        valoresAuditoria.put("ativo", usuario.getAtivo());
        valoresAuditoria.put("bloqueado", usuario.getBloqueado());
        valoresAuditoria.put("grupoId", grupoId(usuario));
        var vinculoAtual = buscarVinculo(usuario);
        if (request.isVinculoInformado() || vinculoAtual != null) valoresAuditoria.put("funcionarioId", vinculoAtual == null ? null : vinculoAtual.id());
        registrarAuditoria(usuario, "UPDATE", valoresAuditoria, autorId);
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
        validarEmailAdministrativo(usuario.getEmail(), usuario);
        if (callerIsAdmin()) return;
        if (containsAdminRole(usuario.getGrupo())) {
            throw new AccessDeniedException("Somente administradores podem alterar contas administrativas");
        }
        grupoUsuarioService.validarDelegacao(obterPermissoesUsuario(usuario));
    }

    @Transactional
    public void delete(Long id) {
        Long empresaId = TenantAccess.requireCurrent();
        bloquearAlteracoesDeAcesso(empresaId);
        Usuario usuario = buscarUsuario(id, empresaId);
        validarAlteracaoDeUsuario(usuario);
        protegerUltimoAdministrador(usuario);
        usuario.setDataExclusao(LocalDateTime.now());
        usuario.setAtivo(false);
        usuarioRepository.saveAndFlush(usuario);
        revokeSessions(usuario.getId());
        invalidarLinks(usuario.getId());
        desvincularFuncionario(usuario);
        audit(usuario, "DELETE", java.util.Map.of("dataExclusao", usuario.getDataExclusao().toString()));
    }

    @Transactional
    public UsuarioResponse alterarSituacao(Long id, boolean ativo) {
        Long empresaId = TenantAccess.requireCurrent();
        bloquearAlteracoesDeAcesso(empresaId);
        Usuario usuario = buscarUsuario(id, empresaId);
        validarAlteracaoDeUsuario(usuario);
        boolean desbloquear = ativo && Boolean.TRUE.equals(usuario.getBloqueado());
        if (Boolean.TRUE.equals(usuario.getAtivo()) == ativo && !desbloquear) return toResponse(usuario);
        if (!ativo) protegerUltimoAdministrador(usuario);
        usuario.setAtivo(ativo);
        if (desbloquear) {
            usuario.setBloqueado(false);
            usuario.setDataBloqueio(null);
            usuario.setMotivoBloqueio(null);
        }
        usuarioRepository.saveAndFlush(usuario);
        if (!ativo) {
            revokeSessions(id);
            invalidarLinks(id);
        }
        audit(usuario, "UPDATE", desbloquear ? java.util.Map.of("ativo", true, "bloqueado", false) : java.util.Map.of("ativo", ativo));
        return toResponse(usuario);
    }

    @Transactional
    public void revogarSessoes(Long id) {
        Long empresaId = TenantAccess.requireCurrent();
        bloquearAlteracoesDeAcesso(empresaId);
        Usuario usuario = buscarUsuario(id, empresaId);
        validarAlteracaoDeUsuario(usuario);
        revokeSessions(id);
        audit(usuario, "UPDATE", java.util.Map.of("sessoes", "revogadas"));
    }

    @Transactional
    public void enviarLinkDeAcesso(Long id, boolean convite) {
        Long empresaId = TenantAccess.requireCurrent();
        bloquearAlteracoesDeAcesso(empresaId);
        Usuario usuario = buscarUsuario(id, empresaId);
        validarAlteracaoDeUsuario(usuario);
        if (!Boolean.TRUE.equals(usuario.getAtivo()) || Boolean.TRUE.equals(usuario.getBloqueado())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT, "Ative e desbloqueie o usuário antes de enviar um link");
        }
        authService.bloquearIdentidade(id);
        if (convite != usuario.isConvitePendente()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT, convite ? "O usuário já definiu sua senha" : "Reenvie o convite de primeiro acesso");
        }
        verificarEnvioEmail();
        if (tokenRepository.countByUsuarioIdAndDataCriacaoAfter(id, LocalDateTime.now().minusMinutes(15)) >= 3) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.TOO_MANY_REQUESTS, "Aguarde alguns minutos antes de solicitar outro link");
        }
        enviarLink(usuario, convite);
    }

    private LocalDateTime enviarLink(Usuario usuario, boolean convite) {
        authService.bloquearIdentidade(usuario.getId());
        invalidarLinks(usuario.getId());
        LocalDateTime agora = LocalDateTime.now();
        LocalDateTime expiraEm = convite ? agora.plusHours(48) : agora.plusMinutes(30);
        String token = authService.emitirTokenDefinicaoSenha(usuario, expiraEm, convite);
        audit(usuario, "UPDATE", java.util.Map.of(convite ? "convite" : "redefinicaoSenha", "link emitido"));
        try {
            if (convite) emailService.sendUserInvitationLink(usuario.getEmail(), usuario.getNomeCompleto(), token);
            else emailService.sendPasswordResetLink(usuario.getEmail(), usuario.getNomeCompleto(), token);
        } catch (org.springframework.mail.MailException ex) {
            log.warn("Falha no envio de link administrativo: {}", ex.getClass().getSimpleName());
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE, "Não foi possível enviar o e-mail. Tente novamente.");
        }
        return expiraEm;
    }

    private void verificarEnvioEmail() {
        if (!emailService.isPasswordResetConfigured()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE, "Envio de e-mails temporariamente indisponível");
        }
    }

    private Usuario buscarUsuario(Long id, Long empresaId) {
        return usuarioRepository.findByIdAndEmpresaId(id, empresaId)
                .filter(usuario -> usuario.getDataExclusao() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado"));
    }

    private void bloquearAlteracoesDeAcesso(Long empresaId) {
        jdbc.queryForObject("select id from empresa where id = ? for update", Long.class, empresaId);
    }

    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
    public void validarAlteracaoDeAcessoPorFuncionario(Long usuarioId, boolean retirarAcesso) {
        Long empresaId = TenantAccess.requireCurrent();
        bloquearAlteracoesDeAcesso(empresaId);
        Usuario usuario = buscarUsuario(usuarioId, empresaId);
        validarAlteracaoDeUsuario(usuario);
        if (retirarAcesso) protegerUltimoAdministrador(usuario);
    }

    private void protegerUltimoAdministrador(Usuario usuario) {
        if (Boolean.TRUE.equals(usuario.getAtivo()) && !Boolean.TRUE.equals(usuario.getBloqueado()) && !usuario.isConvitePendente()
                && containsAdminRole(usuario.getGrupo()) && Boolean.TRUE.equals(usuario.getGrupo().getAtivo())
                && !Boolean.TRUE.equals(jdbc.queryForObject("""
                       select exists(select 1 from funcionarios where empresa_id = ? and usuario_id = ?
                         and status in ('INATIVO','DEMITIDO','APOSENTADO'))
                       """, Boolean.class, usuario.getEmpresaId(), usuario.getId()))
                && usuarioRepository.countActiveAdmins(usuario.getEmpresaId()) <= 1) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT, "A empresa precisa manter pelo menos um administrador ativo");
        }
    }

    private void validarEmailAdministrativo(String email, Usuario usuario) {
        if (emailAdministradorPlataforma == null || !email.equals(normalizeEmail(emailAdministradorPlataforma))) return;
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (usuario == null || !email.equalsIgnoreCase(usuario.getEmail()) || auth == null
                || auth.getAuthorities().stream().noneMatch(autoridade -> "ADMIN_PLATAFORMA".equals(autoridade.getAuthority()))) {
            throw new AccessDeniedException("Endereço reservado à administração da plataforma");
        }
    }

    private void invalidarLinks(Long usuarioId) {
        for (var token : tokenRepository.findByUsuarioIdAndUsadoFalse(usuarioId)) token.setUsado(true);
    }

    @Transactional(readOnly = true)
    public UsuarioResponse getCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new UsernameNotFoundException("Usuário não autenticado");
        }
        
        String email = authentication.getName();
        Long empresaId = TenantAccess.requireCurrent();
        Usuario usuario = usuarioRepository.findByEmailIgnoreCaseAndEmpresaId(email, empresaId)
                .orElseThrow(() -> new UsernameNotFoundException("Usuário não encontrado"));
        
        return toResponse(usuario);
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
        validarEmailAdministrativo(emailNormalizado, usuario);
        if (emailNormalizado.equals(usuario.getEmail())) return toResponse(usuario);
        var autorId = usuario.getId();
        usuarioRepository.findByEmailIgnoreCase(emailNormalizado)
                .filter(outro -> !outro.getId().equals(usuario.getId()))
                .ifPresent(outro -> { throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.CONFLICT, "E-mail indisponível para cadastro"); });
        usuario.setEmail(emailNormalizado);
        Usuario salvo = usuarioRepository.saveAndFlush(usuario);
        revokeSessions(autorId);
        invalidarLinks(autorId);
        registrarAuditoria(salvo, "UPDATE", java.util.Map.of("email", emailNormalizado), autorId);
        return toResponse(salvo);
    }

    private java.util.Set<String> obterPermissoesUsuario(Usuario usuario) {
        return usuario.getGrupo() == null ? java.util.Set.of()
                : grupoUsuarioService.permissoesAtivas(usuario.getGrupo().getId(), usuario.getEmpresaId());
    }

    private Long grupoId(Usuario usuario) { return usuario.getGrupo() == null ? null : usuario.getGrupo().getId(); }
    private String grupoNome(Usuario usuario) { return usuario.getGrupo() == null ? null : usuario.getGrupo().getDescricao(); }

    private UsuarioResponse resumoUsuario(Usuario usuario) {
        return UsuarioResponse.builder()
                .id(usuario.getId())
                .empresaId(usuario.getEmpresaId())
                .nomeCompleto(usuario.getNomeCompleto())
                .login(usuario.getLogin())
                .email(usuario.getEmail())
                .ativo(Boolean.TRUE.equals(usuario.getAtivo()))
                .bloqueado(Boolean.TRUE.equals(usuario.getBloqueado()))
                .ultimoAcesso(usuario.getUltimoAcesso())
                .convitePendente(usuario.isConvitePendente())
                .versao(usuario.getVersao())
                .grupoId(grupoId(usuario))
                .grupoNome(grupoNome(usuario))
                .administrador(containsAdminRole(usuario.getGrupo()) && Boolean.TRUE.equals(usuario.getGrupo().getAtivo()))
                .build();
    }

    private UsuarioResponse toResponse(Usuario usuario) {
        var resposta = resumoUsuario(usuario);
        var perfil = usuario.getPerfil();
        if (perfil != null) {
            resposta.setCargo(perfil.getCargo());
            resposta.setDepartamento(perfil.getDepartamento());
            resposta.setTelefone(perfil.getTelefone());
            resposta.setAvatarUrl(perfil.getAvatarUrl());
            resposta.setPreferencias(perfil.getPreferencias());
        }
        resposta.setPermissions(obterPermissoesUsuario(usuario));
        preencherVinculo(resposta, buscarVinculo(usuario));
        if (usuario.isConvitePendente()) {
            resposta.setConviteTokenExpira(tokenRepository
                    .findFirstByUsuarioIdAndConviteTrueAndUsadoFalseOrderByDataExpiracaoDesc(usuario.getId())
                    .map(com.neritech.saas.gestaoUsuarios.domain.TokenRecuperacaoSenha::getDataExpiracao).orElse(null));
        }
        var inativo = com.neritech.saas.empresa.domain.enums.StatusAssinatura.INATIVO;
        resposta.setSubscriptionStatus(inativo);
        resposta.setPlanoNivel(1);
        assinaturaEmpresaRepository.findFirstByEmpresaIdOrderByDataFimDesc(usuario.getEmpresaId()).ifPresent(assinatura -> {
            var status = assinatura.getStatus();
            if (status == com.neritech.saas.empresa.domain.enums.StatusAssinatura.ATRASADO
                    && assinatura.getGracePeriodEndsAt() != null
                    && assinatura.getGracePeriodEndsAt().isBefore(LocalDateTime.now())) {
                status = com.neritech.saas.empresa.domain.enums.StatusAssinatura.SUSPENSO;
            }
            if (status == com.neritech.saas.empresa.domain.enums.StatusAssinatura.TESTE
                    && com.neritech.saas.trial.service.TrialPolicy.isExpired(assinatura)) status = inativo;
            resposta.setSubscriptionStatus(status);
            resposta.setAssinaturaAtiva(status == com.neritech.saas.empresa.domain.enums.StatusAssinatura.ATIVO
                    || status == com.neritech.saas.empresa.domain.enums.StatusAssinatura.TESTE);
            if (assinatura.getPlano() != null) resposta.setPlanoNivel(assinatura.getPlano().getNivel());
        });
        return resposta;
    }

    private record FuncionarioVinculado(Long id, String nome, Long cargoId, String cargoNome) {}

    private void preencherVinculo(UsuarioResponse resposta, FuncionarioVinculado funcionario) {
        if (funcionario == null) return;
        resposta.setFuncionarioId(funcionario.id());
        resposta.setFuncionarioNome(funcionario.nome());
        resposta.setCargoId(funcionario.cargoId());
        resposta.setCargoNome(funcionario.cargoNome());
    }

    private FuncionarioVinculado buscarVinculo(Usuario usuario) {
        return jdbc.query("""
                select f.id, f.nome_completo, f.cargo_id, c.nome from funcionarios f
                left join cargos c on c.id = f.cargo_id and c.empresa_id = f.empresa_id
                where f.empresa_id = ? and f.usuario_id = ?
                """, rs -> rs.next()
                ? new FuncionarioVinculado(rs.getLong(1), rs.getString(2), rs.getObject(3, Long.class), rs.getString(4)) : null,
                usuario.getEmpresaId(), usuario.getId());
    }

    private void revokeSessions(Long usuarioId) {
        for (var session : sessaoUsuarioRepository.findByUsuarioIdAndAtivoTrue(usuarioId)) {
            session.setAtivo(false);
            sessaoUsuarioRepository.save(session);
        }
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
        Boolean elegivel = jdbc.query("""
                select id from funcionarios
                where id = ? and empresa_id = ? and (status = 'ATIVO' or usuario_id = ?)
                and (usuario_id is null or usuario_id = ?)
                for update
                """, rs -> { return rs.next(); }, funcionarioId, empresaId, usuario.getId(), usuario.getId());
        if (!Boolean.TRUE.equals(elegivel)) {
            throw new ResourceNotFoundException("Funcionário não encontrado, inativo ou já vinculado");
        }
        jdbc.update("""
                update funcionarios set usuario_id = null, versao = versao + 1, data_atualizacao = now()
                where empresa_id = ? and usuario_id = ? and id <> ?
                """, empresaId, usuario.getId(), funcionarioId);
        jdbc.update("""
                update funcionarios set usuario_id = ?, versao = versao + 1, data_atualizacao = now()
                where empresa_id = ? and id = ? and usuario_id is null
                """, usuario.getId(), empresaId, funcionarioId);
    }

    private void desvincularFuncionario(Usuario usuario) {
        jdbc.update("""
                update funcionarios set usuario_id = null, versao = versao + 1, data_atualizacao = now()
                where empresa_id = ? and usuario_id = ?
                """, usuario.getEmpresaId(), usuario.getId());
    }

    private Long autorDaAlteracao(Long empresaId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null) throw new AccessDeniedException("Autor da alteração não autenticado");
        return usuarioRepository.findByEmailIgnoreCaseAndEmpresaId(auth.getName(), empresaId)
                .map(Usuario::getId)
                .orElseThrow(() -> new AccessDeniedException("Autor da alteração não pertence à empresa"));
    }

    private void audit(Usuario usuario, String operacao, java.util.Map<String, ?> valores) {
        registrarAuditoria(usuario, operacao, valores, autorDaAlteracao(usuario.getEmpresaId()));
    }

    private void registrarAuditoria(Usuario usuario, String operacao, java.util.Map<String, ?> valores, Long autorId) {
        try {
            jdbc.update("""
                    insert into logs_alteracoes (empresa_id, tabela_afetada, registro_id, operacao,
                    campos_alterados, valores_novos, usuario_responsavel, contexto_operacao, data_alteracao)
                    values (?, 'usuarios', ?, ?, ?, ?, ?, 'ADM-003', current_timestamp)
                    """, usuario.getEmpresaId(), usuario.getId(), operacao,
                    objectMapper.writeValueAsString(valores.keySet()), objectMapper.writeValueAsString(valores), autorId);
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
