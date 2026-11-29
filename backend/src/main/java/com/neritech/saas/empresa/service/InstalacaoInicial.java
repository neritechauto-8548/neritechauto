package com.neritech.saas.empresa.service;

import com.neritech.saas.empresa.domain.ConfiguracaoEmpresa;
import com.neritech.saas.empresa.repository.ConfiguracaoEmpresaRepository;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.gestaoUsuarios.domain.GrupoUsuario;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.gestaoUsuarios.service.GrupoUsuarioService;
import com.neritech.saas.rh.domain.Funcionario;
import com.neritech.saas.rh.domain.enums.StatusFuncionario;
import com.neritech.saas.rh.repository.FuncionarioRepository;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@ConditionalOnProperty(name = "neritech.bootstrap.enabled", havingValue = "true")
@RequiredArgsConstructor
public class InstalacaoInicial implements ApplicationRunner {
    private static final String NOME_EMPRESA = "NERITECH AUTO — Administração Inicial";
    private static final String NOME_ADMINISTRADOR = "Administrador Inicial";

    private final JdbcTemplate banco;
    private final EmpresaRepository empresas;
    private final EmpresaService empresaService;
    private final ConfiguracaoEmpresaRepository configuracoes;
    private final GrupoUsuarioRepository grupos;
    private final GrupoUsuarioService permissoes;
    private final UsuarioRepository usuarios;
    private final FuncionarioRepository funcionarios;
    private final PasswordEncoder senhas;

    @Value("${neritech.bootstrap.email}")
    private String emailConfigurado;

    @Value("${neritech.bootstrap.password}")
    private String senhaConfigurada;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        // Serializa o bootstrap e impede a criação de empresas entre a verificação e o provisionamento.
        banco.execute("LOCK TABLE empresa IN SHARE ROW EXCLUSIVE MODE");
        boolean concluida = Boolean.TRUE.equals(banco.queryForObject(
                "select exists (select 1 from instalacao_sistema)", Boolean.class));
        if (concluida || empresas.count() != 0 || usuarios.count() != 0) {
            return;
        }

        String email = emailConfigurado.strip().toLowerCase(Locale.ROOT);
        if (email.length() > 120 || !email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new IllegalStateException("Configure um NERITECH_BOOTSTRAP_EMAIL válido.");
        }
        if (senhaConfigurada.isBlank() || senhaConfigurada.length() < 16
                || senhaConfigurada.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalStateException("NERITECH_BOOTSTRAP_PASSWORD exige 16 caracteres ou mais e até 72 bytes.");
        }
        var empresa = empresaService.criarParaInstalacao(NOME_EMPRESA, email);
        var configuracao = new ConfiguracaoEmpresa();
        configuracao.setEmpresa(empresa);
        configuracoes.save(configuracao);

        GrupoUsuario grupo = grupos.saveAndFlush(GrupoUsuario.builder()
                .empresaId(empresa.getId())
                .descricao(GrupoUsuario.ADMINISTRADOR_GERAL)
                .sistema(true)
                .ativo(true)
                .build());
        permissoes.concederTodasAsPermissoes(grupo.getId(), empresa.getId());

        Usuario administrador = usuarios.save(Usuario.builder()
                .empresaId(empresa.getId())
                .nomeCompleto(NOME_ADMINISTRADOR)
                .email(email)
                .login("admin-inicial")
                .senha(senhas.encode(senhaConfigurada))
                .grupo(grupo)
                .build());
        Funcionario funcionario = new Funcionario();
        funcionario.setEmpresaId(empresa.getId());
        funcionario.setUsuarioId(administrador.getId());
        funcionario.setNomeCompleto(NOME_ADMINISTRADOR);
        funcionario.setMatricula("adm-01");
        funcionario.setDataAdmissao(LocalDate.now());
        funcionario.setStatus(StatusFuncionario.ATIVO);
        funcionarios.save(funcionario);
        carregarStatusDeOrdemServico(empresa.getId());
        banco.update("insert into instalacao_sistema default values");
    }

    private void carregarStatusDeOrdemServico(Long empresaId) {
        banco.update("""
                insert into status_os (empresa_id, nome, codigo, cor_identificacao, ordem_exibicao,
                                       sistema, finaliza_os, cancela_os)
                select ?, nome, codigo, cor, ordem, true, finaliza, cancela
                from (values
                    ('Aberta', 'ABERTA', '#3B82F6', 1, false, false),
                    ('Em Diagnóstico', 'DIAGNOSTICO', '#F59E0B', 2, false, false),
                    ('Aguardando Aprovação', 'AGUARDANDO_APROVACAO', '#EF4444', 3, false, false),
                    ('Aprovada', 'APROVADA', '#10B981', 4, false, false),
                    ('Em Execução', 'EM_EXECUCAO', '#8B5CF6', 5, false, false),
                    ('Aguardando Peças', 'AGUARDANDO_PECAS', '#F97316', 6, false, false),
                    ('Concluída', 'CONCLUIDA', '#059669', 7, true, false),
                    ('Entregue', 'ENTREGUE', '#047857', 8, true, false),
                    ('Cancelada', 'CANCELADA', '#DC2626', 9, false, true)
                ) as status(nome, codigo, cor, ordem, finaliza, cancela)
                """, empresaId);
    }
}
