package com.neritech.saas.backoffice.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class BackofficeBootstrap implements ApplicationRunner {
    private final JdbcTemplate banco;
    private final PasswordEncoder codificador;
    private final BackofficeMfaService mfa;
    private final String nome;
    private final String email;
    private final String senha;
    private final String segredoMfa;

    public BackofficeBootstrap(JdbcTemplate banco, PasswordEncoder codificador, BackofficeMfaService mfa,
                               @Value("${neritech.backoffice.bootstrap.nome:}") String nome,
                               @Value("${neritech.backoffice.bootstrap.email:}") String email,
                               @Value("${neritech.backoffice.bootstrap.senha:}") String senha,
                               @Value("${neritech.backoffice.bootstrap.totp-segredo:}") String segredoMfa) {
        this.banco = banco;
        this.codificador = codificador;
        this.mfa = mfa;
        this.nome = nome;
        this.email = email;
        this.senha = senha;
        this.segredoMfa = segredoMfa;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        boolean configurado = !nome.isBlank() || !email.isBlank() || !senha.isBlank() || !segredoMfa.isBlank();
        if (!configurado) return;
        if (nome.isBlank() || email.isBlank() || senha.length() < 14 || segredoMfa.isBlank()) {
            throw new IllegalStateException("Bootstrap do Backoffice exige nome, e-mail, senha com 14+ caracteres e segredo TOTP externo.");
        }
        Integer existente = banco.queryForObject("select count(*) from administradores_plataforma where lower(email) = lower(?)", Integer.class, email.trim());
        if (existente != null && existente > 0) return;
        String mfaCifrado = mfa.cifrar(segredoMfa.trim());
        Long id = banco.queryForObject("""
                insert into administradores_plataforma (nome, email, senha_hash, segredo_mfa_cifrado)
                values (?, ?, ?, ?) returning id
                """, Long.class, nome.trim(), email.trim(), codificador.encode(senha), mfaCifrado);
        banco.update("""
                insert into administradores_perfis_backoffice (administrador_id, perfil_id)
                select ?, id from perfis_backoffice where codigo = 'SUPERADMINISTRADOR'
                """, id);
    }
}
