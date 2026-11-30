package com.neritech.saas.config;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.domain.ConfiguracaoEmpresa;
import com.neritech.saas.empresa.domain.Empresa;
import com.neritech.saas.empresa.repository.ConfiguracaoEmpresaRepository;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.empresa.service.EmpresaService;
import com.neritech.saas.gestaoUsuarios.domain.GrupoUsuario;
import com.neritech.saas.gestaoUsuarios.domain.CatalogoPermissoesGrupo;
import com.neritech.saas.gestaoUsuarios.domain.PerfilUsuario;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.gestaoUsuarios.service.GrupoUsuarioService;
import com.neritech.saas.rh.domain.Cargo;
import com.neritech.saas.rh.domain.Funcionario;
import com.neritech.saas.rh.domain.enums.StatusFuncionario;
import com.neritech.saas.rh.repository.CargoRepository;
import com.neritech.saas.rh.repository.FuncionarioRepository;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.context.annotation.Profile;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;

/** Opt-in DEV seed for a dedicated QA tenant; existing user credentials are never changed. */
@Component
@Profile("dev")
@ConditionalOnProperty(name = "neritech.seed.enabled", havingValue = "true")
@RequiredArgsConstructor
@Slf4j
public class DevSeedRunner implements ApplicationRunner {
    private static final String COMPANY_CNPJ = gerarCnpj("999999990001");
    private static final String COMPANY_NAME = "NERITECH QA 01";
    private static final String ADMIN_LOGIN = "qa.admin";
    private static final String ADMIN_GROUP = GrupoUsuario.ADMINISTRADOR_GERAL;
    private static final String ADMIN_ROLE = "Administrador QA";

    private final EmpresaRepository empresas;
    private final EmpresaService empresaService;
    private final ConfiguracaoEmpresaRepository configuracoes;
    private final GrupoUsuarioRepository grupos;
    private final GrupoUsuarioService permissoes;
    private final UsuarioRepository usuarios;
    private final CargoRepository cargos;
    private final FuncionarioRepository funcionarios;
    private final PasswordEncoder passwordEncoder;
    private final Environment environment;
    private final JdbcTemplate jdbc;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        jdbc.execute("select pg_advisory_xact_lock(784215039214)");
        String email = environment.getRequiredProperty("NERITECH_QA_ADMIN_EMAIL").trim().toLowerCase(Locale.ROOT);
        if (!email.endsWith("@neritech.test")) {
            throw new IllegalStateException("O seed DEV só aceita uma conta fictícia no domínio neritech.test.");
        }
        String rawPassword = environment.getRequiredProperty("NERITECH_QA_ADMIN_PASSWORD");
        if (rawPassword.length() < 16 || rawPassword.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalStateException("E2E_ADMIN_PASSWORD must contain 16-72 UTF-8 bytes for the configured BCrypt encoder.");
        }

        Empresa empresa = ensureEmpresa();
        Long empresaId = empresa.getId();
        TenantContext.setCurrentTenant(empresaId);
        try {
            GrupoUsuario grupo = ensureAdminGroup(empresaId);
            Cargo cargo = ensureCargo(empresaId);
            Usuario usuario = ensureAdminUser(empresaId, grupo, email, rawPassword);
            ensureFuncionario(empresaId, usuario, cargo);
            ensurePerfil(usuario, empresaId);
            ensureConfiguracoes(empresa);
            log.info("DEV QA seed ready: companyId={}, userId={}, groupId={}",
                    empresaId, usuario.getId(), grupo.getId());
        } finally {
            TenantContext.clear();
        }
    }

    private Empresa ensureEmpresa() {
        var existente = empresas.buscarPorDocumento(COMPANY_CNPJ);
        if (existente.isPresent()) {
            Empresa empresa = existente.get();
            if (!COMPANY_NAME.equals(empresa.getNomeFantasia())) {
                throw new IllegalStateException("O documento reservado ao seed DEV já pertence a outra empresa.");
            }
            return empresa;
        }

        Empresa empresa = new Empresa();
        empresa.setNomeFantasia(COMPANY_NAME);
        empresa.setRazaoSocial("Oficina NERITECH QA 01");
        empresa.setCnpj(COMPANY_CNPJ);
        empresa.setEmail("oficina.qa01@neritech.test");
        empresa.setTipoPessoa("PJ");
        empresa.setTipoEmpresa("MECANICA");
        empresa.setSegmento("OFICINA");
        return empresaService.createTrial(empresa, null);
    }

    private GrupoUsuario ensureAdminGroup(Long empresaId) {
        var existing = grupos.findAllByEmpresaId(empresaId).stream()
                .filter(group -> ADMIN_GROUP.equalsIgnoreCase(group.getDescricao()))
                .findFirst();
        if (existing.isPresent()) {
            GrupoUsuario group = existing.get();
            if (!group.administradorDoSistema() || !Boolean.TRUE.equals(group.getAtivo())) {
                throw new IllegalStateException("O grupo QA existente não é o administrador de sistema ativo; o seed não o altera.");
            }
            var expectedPermissions = CatalogoPermissoesGrupo.PERMISSOES.stream()
                    .map(permissao -> permissao.valor()).collect(java.util.stream.Collectors.toUnmodifiableSet());
            if (!permissoes.permissoesAtivas(group.getId(), empresaId).equals(expectedPermissions)) {
                throw new IllegalStateException("As permissões do grupo QA existente divergem; o seed não as altera.");
            }
            return group;
        }

        GrupoUsuario group = grupos.saveAndFlush(GrupoUsuario.builder()
                .empresaId(empresaId)
                .descricao(ADMIN_GROUP)
                .sistema(true)
                .ativo(true)
                .build());
        permissoes.concederTodasAsPermissoes(group.getId(), empresaId);
        return group;
    }

    private Cargo ensureCargo(Long empresaId) {
        return cargos.findByEmpresaIdAndNomeIgnoreCase(empresaId, ADMIN_ROLE).orElseGet(() -> {
            Cargo cargo = new Cargo();
            cargo.setEmpresaId(empresaId);
            cargo.setNome(ADMIN_ROLE);
            cargo.setDescricao("Cargo administrativo fictício da empresa QA DEV.");
            cargo.setNivelHierarquico(1);
            cargo.setAtivo(true);
            return cargos.saveAndFlush(cargo);
        });
    }

    private Usuario ensureAdminUser(Long empresaId, GrupoUsuario grupo, String email, String rawPassword) {
        var pertencenteAoTenant = usuarios.findByEmailIgnoreCaseAndEmpresaId(email, empresaId);
        var global = usuarios.findByEmailIgnoreCase(email);
        if (pertencenteAoTenant.isEmpty() && global.isPresent()) {
            throw new IllegalStateException("O e-mail QA já está associado a outra empresa; o seed não altera esse usuário.");
        }

        if (pertencenteAoTenant.isPresent()) {
            Usuario existente = pertencenteAoTenant.get();
            if (!ADMIN_LOGIN.equals(existente.getLogin())
                    || !Boolean.TRUE.equals(existente.getAtivo())
                    || Boolean.TRUE.equals(existente.getBloqueado())
                    || existente.getGrupo() == null
                    || !grupo.getId().equals(existente.getGrupo().getId())
                    || existente.getSenha() == null
                    || !passwordEncoder.matches(rawPassword, existente.getSenha())) {
                throw new IllegalStateException("A conta QA já existe com dados diferentes; o seed não altera credenciais nem permissões existentes.");
            }
            return existente;
        }

        Usuario usuario = Usuario.builder()
                .empresaId(empresaId)
                .nomeCompleto("Administrador QA 01")
                .email(email)
                .login(ADMIN_LOGIN)
                .senha(passwordEncoder.encode(rawPassword))
                .grupo(grupo)
                .ativo(true)
                .bloqueado(false)
                .deveTrocarSenha(false)
                .build();
        return usuarios.saveAndFlush(usuario);
    }

    private void ensureFuncionario(Long empresaId, Usuario usuario, Cargo cargo) {
        if (funcionarios.findByEmpresaIdAndUsuarioId(empresaId, usuario.getId()).isPresent()) return;
        Funcionario funcionario = new Funcionario();
        funcionario.setEmpresaId(empresaId);
        funcionario.setUsuarioId(usuario.getId());
        funcionario.setMatricula("QA-ADMIN-01");
        funcionario.setNomeCompleto("Administrador QA 01");
        funcionario.setCargoId(cargo.getId());
        funcionario.setDataAdmissao(LocalDate.now());
        funcionario.setStatus(StatusFuncionario.ATIVO);
        funcionarios.saveAndFlush(funcionario);
    }

    private void ensurePerfil(Usuario usuario, Long empresaId) {
        PerfilUsuario perfil = usuario.getPerfil();
        if (perfil != null) return;
        perfil = new PerfilUsuario();
        perfil.setEmpresaId(empresaId);
        perfil.setUsuario(usuario);
        perfil.setCargo("Administrador");
        perfil.setDepartamento("Administrativo");
        usuario.setPerfil(perfil);
        usuarios.saveAndFlush(usuario);
    }

    private void ensureConfiguracoes(Empresa empresa) {
        if (!configuracoes.existsByEmpresaId(empresa.getId())) {
            ConfiguracaoEmpresa configuracao = new ConfiguracaoEmpresa();
            configuracao.setEmpresa(empresa);
            configuracoes.saveAndFlush(configuracao);
        }
    }

    private static String gerarCnpj(String raiz) {
        if (raiz == null || !raiz.matches("[0-9]{12}")) {
            throw new IllegalArgumentException("A raiz do CNPJ de seed deve conter 12 dígitos.");
        }
        int primeiro = digitoCnpj(raiz, new int[]{5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2});
        int segundo = digitoCnpj(raiz + primeiro, new int[]{6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2});
        return raiz + primeiro + segundo;
    }

    private static int digitoCnpj(String valor, int[] pesos) {
        int soma = 0;
        for (int indice = 0; indice < valor.length(); indice++) {
            soma += Character.digit(valor.charAt(indice), 10) * pesos[indice];
        }
        int resto = soma % 11;
        return resto < 2 ? 0 : 11 - resto;
    }
}
