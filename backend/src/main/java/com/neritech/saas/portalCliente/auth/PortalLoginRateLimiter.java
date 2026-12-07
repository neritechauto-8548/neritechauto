package com.neritech.saas.portalCliente.auth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;

import java.util.List;

@Service
public class PortalLoginRateLimiter {
    private final JdbcTemplate jdbc;
    private final PortalTokens tokens;
    private final int maxTentativas;
    private final long janelaSegundos;

    public PortalLoginRateLimiter(JdbcTemplate jdbc, PortalTokens tokens,
            @Value("${neritech.portal.auth.max-failed-attempts:5}") int maxTentativas,
            @Value("${neritech.portal.auth.window-seconds:900}") long janelaSegundos) {
        this.jdbc = jdbc;
        this.tokens = tokens;
        this.maxTentativas = Math.max(3, maxTentativas);
        this.janelaSegundos = Math.max(60, janelaSegundos);
    }

    public boolean bloqueado(String email, String endereco) {
        return sujeitos(email, endereco).stream().anyMatch(sujeito -> Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM public.tentativas_portal WHERE finalidade = 'LOGIN' "
                        + "AND sujeito_digest = ? AND bloqueada_ate > CURRENT_TIMESTAMP)",
                Boolean.class, sujeito)));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void registrarFalha(String email, String endereco) {
        for (String sujeito : sujeitos(email, endereco)) {
            jdbc.update("""
                    INSERT INTO public.tentativas_portal
                        (finalidade, sujeito_digest, janela_inicio, tentativas, atualizada_em)
                    VALUES ('LOGIN', ?, CURRENT_TIMESTAMP, 1, CURRENT_TIMESTAMP)
                    ON CONFLICT (finalidade, sujeito_digest) DO UPDATE SET
                        tentativas = CASE
                            WHEN tentativas_portal.janela_inicio < CURRENT_TIMESTAMP - (? * INTERVAL '1 second') THEN 1
                            ELSE tentativas_portal.tentativas + 1
                        END,
                        janela_inicio = CASE
                            WHEN tentativas_portal.janela_inicio < CURRENT_TIMESTAMP - (? * INTERVAL '1 second') THEN CURRENT_TIMESTAMP
                            ELSE tentativas_portal.janela_inicio
                        END,
                        bloqueada_ate = CASE
                            WHEN (CASE
                                WHEN tentativas_portal.janela_inicio < CURRENT_TIMESTAMP - (? * INTERVAL '1 second') THEN 1
                                ELSE tentativas_portal.tentativas + 1
                            END) >= ?
                            THEN GREATEST(COALESCE(tentativas_portal.bloqueada_ate, CURRENT_TIMESTAMP),
                                          CURRENT_TIMESTAMP + (? * INTERVAL '1 second'))
                            ELSE tentativas_portal.bloqueada_ate
                        END,
                        atualizada_em = CURRENT_TIMESTAMP
                    """, sujeito, janelaSegundos, janelaSegundos, janelaSegundos, maxTentativas, janelaSegundos);
        }
    }

    @Transactional
    public void limparEmail(String email) {
        String sujeito = tokens.hmac("LOGIN_EMAIL", normalizar(email));
        jdbc.update("DELETE FROM public.tentativas_portal WHERE finalidade = 'LOGIN' AND sujeito_digest = ?", sujeito);
    }

    private List<String> sujeitos(String email, String endereco) {
        return List.of(
                tokens.hmac("LOGIN_EMAIL", normalizar(email)),
                tokens.hmac("LOGIN_IP", endereco == null || endereco.isBlank() ? "unknown" : endereco.trim()));
    }

    private String normalizar(String email) {
        return email == null ? "" : email.trim().toLowerCase(java.util.Locale.ROOT);
    }
}
