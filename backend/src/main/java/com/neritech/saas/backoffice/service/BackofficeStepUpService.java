package com.neritech.saas.backoffice.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class BackofficeStepUpService {
    private final JdbcTemplate banco;
    private final PasswordEncoder codificador;
    private final BackofficeMfaService mfa;

    @Transactional(readOnly = true)
    public void validarSenhaAtual(long administradorId, String senhaAtual) {
        String senhaHash;
        try {
            senhaHash = banco.queryForObject("select senha_hash from administradores_plataforma where id = ? and ativo = true",
                    String.class, administradorId);
        } catch (org.springframework.dao.EmptyResultDataAccessException inexistente) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Reautenticação administrativa inválida.");
        }
        if (senhaAtual == null || senhaAtual.isBlank() || !codificador.matches(senhaAtual, senhaHash)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Reautenticação administrativa inválida.");
        }
    }

    /** Consome o fator em transação própria para que uma operação negada não permita reutilizá-lo. */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void validar(long administradorId, String senhaAtual, String codigoMfa) {
        Credencial credencial;
        try {
            credencial = banco.queryForObject("""
                    select senha_hash, segredo_mfa_cifrado, ultimo_mfa_step
                    from administradores_plataforma where id = ? and ativo = true for update
                    """, (rs, row) -> new Credencial(rs.getString("senha_hash"), rs.getString("segredo_mfa_cifrado"),
                    (Long) rs.getObject("ultimo_mfa_step")), administradorId);
        } catch (org.springframework.dao.EmptyResultDataAccessException inexistente) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Reautenticação administrativa inválida.");
        }
        if (!codificador.matches(senhaAtual, credencial.senhaHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Reautenticação administrativa inválida.");
        }
        long passo;
        try {
            passo = mfa.passoValido(credencial.mfaCifrado(), codigoMfa);
        } catch (RuntimeException erro) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "MFA administrativo indisponível.");
        }
        if (passo < 0 || (credencial.ultimoMfaStep() != null && passo <= credencial.ultimoMfaStep())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "Informe um novo código MFA, diferente do usado no último acesso.");
        }
        int atualizado = banco.update("update administradores_plataforma set ultimo_mfa_step = ?, atualizado_em = current_timestamp where id = ? and ativo = true",
                passo, administradorId);
        if (atualizado != 1) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Reautenticação administrativa inválida.");
    }

    private record Credencial(String senhaHash, String mfaCifrado, Long ultimoMfaStep) {}
}
