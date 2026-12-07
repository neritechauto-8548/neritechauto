package com.neritech.saas.portalCliente.auth;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Locale;

@Service
public class PortalAlteracaoEmailService {
    private final JdbcTemplate jdbc;
    private final PortalTokens tokens;
    private final PortalOutboxService outbox;
    private final PasswordEncoder senhaEncoder;
    private final String portalUrl;

    public PortalAlteracaoEmailService(JdbcTemplate jdbc, PortalTokens tokens, PortalOutboxService outbox,
                                       @Qualifier("portalPasswordEncoder") PasswordEncoder senhaEncoder,
                                       @Value("${neritech.portal.url-base:http://localhost:3001}") String portalUrl) {
        this.jdbc = jdbc;
        this.tokens = tokens;
        this.outbox = outbox;
        this.senhaEncoder = senhaEncoder;
        this.portalUrl = portalUrl.replaceAll("/+$", "");
    }

    @Transactional
    public void solicitar(PortalPrincipal principal, PortalAlteracaoEmailRequest request) {
        String novoEmail = normalizar(request.novoEmail());
        ContaLinha conta = jdbc.query("""
                SELECT id, email_normalizado, senha_hash, estado
                FROM public.contas_portal WHERE id = ? FOR UPDATE
                """, (rs, row) -> new ContaLinha(rs.getLong("id"), rs.getString("email_normalizado"),
                rs.getString("senha_hash"), rs.getString("estado")), principal.contaId())
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));

        if (!"ATIVA".equals(conta.estado())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "A conta não está ativa.");
        }
        if (!senhaEncoder.matches(request.senhaAtual(), conta.senhaHash())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "A senha atual não confere.");
        }
        if (conta.email().equals(novoEmail)) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Informe um endereço diferente do e-mail atual.");
        }
        if (Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM public.contas_portal WHERE email_normalizado = ? AND id <> ?)",
                Boolean.class, novoEmail, conta.id()))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Este e-mail já está associado a outra conta.");
        }

        revogarSolicitacoesPendentes(conta.id());
        String token = tokens.gerar();
        Instant expiracao = Instant.now().plusSeconds(1800);
        Long tokenId = jdbc.queryForObject("""
                INSERT INTO public.tokens_conta_portal
                    (conta_id, finalidade, email_destino_normalizado, token_digest, criado_em, expira_em)
                VALUES (?, 'ALTERACAO_EMAIL', ?, ?, CURRENT_TIMESTAMP, ?)
                RETURNING id
                """, Long.class, conta.id(), novoEmail, tokens.digest(token), Timestamp.from(expiracao));
        outbox.enfileirarConfirmacaoEmail(tokenId, novoEmail,
                portalUrl + "/confirmar-email#token=" + token);
        registrarAuditoria(conta.id(), "ALTERACAO_EMAIL_SOLICITADA", "SUCESSO");
    }

    @Transactional
    public void confirmar(String tokenBruto) {
        String digest = tokens.digest(tokenBruto);
        List<TokenLinha> encontradas = jdbc.query("""
                SELECT t.id AS token_id, t.conta_id, t.email_destino_normalizado, t.expira_em,
                       t.consumido_em, t.revogado_em, c.email_normalizado AS email_atual, c.estado
                FROM public.tokens_conta_portal t
                JOIN public.contas_portal c ON c.id = t.conta_id
                WHERE t.token_digest = ? AND t.finalidade = 'ALTERACAO_EMAIL'
                FOR UPDATE OF t, c
                """, (rs, row) -> new TokenLinha(rs.getLong("token_id"), rs.getLong("conta_id"),
                rs.getString("email_destino_normalizado"), rs.getTimestamp("expira_em").toInstant(),
                rs.getTimestamp("consumido_em") != null, rs.getTimestamp("revogado_em") != null,
                rs.getString("email_atual"), rs.getString("estado")), digest);
        TokenLinha token = encontradas.stream().findFirst().orElse(null);
        if (token == null || token.consumido() || token.revogado()
                || !token.expiraEm().isAfter(Instant.now()) || !"ATIVA".equals(token.estado())) {
            throw new ResponseStatusException(HttpStatus.GONE, "O link de confirmação é inválido ou expirou.");
        }

        try {
            int atualizadas = jdbc.update("""
                    UPDATE public.contas_portal
                    SET email_normalizado = ?, email_verificado_em = CURRENT_TIMESTAMP,
                        versao = versao + 1, atualizada_em = CURRENT_TIMESTAMP
                    WHERE id = ? AND estado = 'ATIVA'
                    """, token.emailDestino(), token.contaId());
            if (atualizadas != 1) throw new ResponseStatusException(HttpStatus.GONE,
                    "O link de confirmação é inválido ou expirou.");
        } catch (DataIntegrityViolationException conflito) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Este e-mail foi associado a outra conta antes da confirmação.");
        }

        int consumido = jdbc.update("""
                UPDATE public.tokens_conta_portal SET consumido_em = CURRENT_TIMESTAMP
                WHERE id = ? AND finalidade = 'ALTERACAO_EMAIL' AND consumido_em IS NULL
                  AND revogado_em IS NULL AND expira_em > CURRENT_TIMESTAMP
                """, token.id());
        if (consumido != 1) throw new ResponseStatusException(HttpStatus.GONE,
                "O link de confirmação é inválido ou expirou.");
        revogarSolicitacoesPendentes(token.contaId());
        jdbc.update("""
                UPDATE public.sessoes_portal SET revogada_em = CURRENT_TIMESTAMP
                WHERE conta_id = ? AND revogada_em IS NULL
                """, token.contaId());
        outbox.enfileirarAvisoEmailAlterado(token.id(), token.emailAtual(), token.emailDestino());
        registrarAuditoria(token.contaId(), "EMAIL_ALTERADO", "SUCESSO");
    }

    private void revogarSolicitacoesPendentes(long contaId) {
        List<Long> tokensPendentes = jdbc.query("""
                SELECT id FROM public.tokens_conta_portal
                WHERE conta_id = ? AND finalidade = 'ALTERACAO_EMAIL'
                  AND consumido_em IS NULL AND revogado_em IS NULL
                FOR UPDATE
                """, (rs, row) -> rs.getLong("id"), contaId);
        for (Long tokenId : tokensPendentes) {
            String chave = tokens.hmac("OUTBOX_IDEMPOTENCIA", "ALTERACAO_EMAIL:" + tokenId);
            jdbc.update("""
                    UPDATE public.outbox_portal SET estado = 'CANCELADA'
                    WHERE chave_idempotencia = ? AND estado IN ('PENDENTE', 'FALHA')
                    """, chave);
        }
        jdbc.update("""
                UPDATE public.tokens_conta_portal SET revogado_em = CURRENT_TIMESTAMP
                WHERE conta_id = ? AND finalidade = 'ALTERACAO_EMAIL'
                  AND consumido_em IS NULL AND revogado_em IS NULL
                """, contaId);
    }

    private void registrarAuditoria(long contaId, String acao, String resultado) {
        jdbc.update("""
                INSERT INTO public.auditoria_portal (conta_id, ator_tipo, ator_id, acao, resultado, criado_em)
                VALUES (?, 'CLIENTE', ?, ?, ?, CURRENT_TIMESTAMP)
                """, contaId, contaId, acao, resultado);
    }

    private String normalizar(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private record ContaLinha(long id, String email, String senhaHash, String estado) { }

    private record TokenLinha(long id, long contaId, String emailDestino, Instant expiraEm, boolean consumido,
                              boolean revogado, String emailAtual, String estado) { }
}
