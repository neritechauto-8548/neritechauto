package com.neritech.saas.portalCliente.auth;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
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
public class PortalRecuperacaoService {
    private final JdbcTemplate jdbc;
    private final PortalTokens tokens;
    private final PortalOutboxService outbox;
    private final PasswordEncoder senhaEncoder;
    private final String portalUrl;
    private final int maxTentativas;
    private final long janelaSegundos;

    public PortalRecuperacaoService(JdbcTemplate jdbc, PortalTokens tokens, PortalOutboxService outbox,
                                    @Qualifier("portalPasswordEncoder") PasswordEncoder senhaEncoder,
                                    @Value("${neritech.portal.url-base:http://localhost:3001}") String portalUrl,
                                    @Value("${neritech.portal.recuperacao.max-tentativas:3}") int maxTentativas,
                                    @Value("${neritech.portal.recuperacao.janela-segundos:900}") long janelaSegundos) {
        this.jdbc = jdbc;
        this.tokens = tokens;
        this.outbox = outbox;
        this.senhaEncoder = senhaEncoder;
        this.portalUrl = portalUrl.replaceAll("/+$", "");
        this.maxTentativas = Math.max(1, maxTentativas);
        this.janelaSegundos = Math.max(60, janelaSegundos);
    }

    @Transactional
    public void solicitar(PortalRecuperacaoRequest request, String endereco) {
        String email = normalizar(request.email());
        if (limiteAtingido(email, endereco)) return;

        List<ContaLinha> contas = jdbc.query("""
                SELECT id, nome FROM public.contas_portal
                WHERE email_normalizado = ? AND estado = 'ATIVA'
                """, (rs, row) -> new ContaLinha(rs.getLong("id"), rs.getString("nome")), email);
        ContaLinha conta = contas.stream().findFirst().orElse(null);
        if (conta == null) return;

        jdbc.update("""
                UPDATE public.tokens_conta_portal
                SET revogado_em = CURRENT_TIMESTAMP
                WHERE conta_id = ? AND finalidade = 'RECUPERACAO'
                  AND consumido_em IS NULL AND revogado_em IS NULL
                """, conta.id());

        String token = tokens.gerar();
        Instant expiracao = Instant.now().plusSeconds(1800);
        Long tokenId = jdbc.queryForObject("""
                INSERT INTO public.tokens_conta_portal
                    (conta_id, finalidade, email_destino_normalizado, token_digest, criado_em, expira_em)
                VALUES (?, 'RECUPERACAO', NULL, ?, CURRENT_TIMESTAMP, ?)
                RETURNING id
                """, Long.class, conta.id(), tokens.digest(token), Timestamp.from(expiracao));
        outbox.enfileirarRecuperacao(tokenId, email, portalUrl + "/redefinir-senha#token=" + token);
        jdbc.update("""
                INSERT INTO public.auditoria_portal (conta_id, ator_tipo, ator_id, acao, resultado, criado_em)
                VALUES (?, 'CLIENTE', ?, 'RECUPERACAO_SOLICITADA', 'SUCESSO', CURRENT_TIMESTAMP)
                """, conta.id(), conta.id());
    }

    @Transactional
    public void redefinir(PortalRedefinicaoSenhaRequest request) {
        String digest = tokens.digest(request.token());
        List<TokenLinha> tokensEncontrados = jdbc.query("""
                SELECT t.id, t.conta_id, t.finalidade, t.expira_em, t.consumido_em, t.revogado_em,
                       c.estado, c.senha_hash
                FROM public.tokens_conta_portal t
                JOIN public.contas_portal c ON c.id = t.conta_id
                WHERE t.token_digest = ?
                FOR UPDATE OF t, c
                """, (rs, row) -> new TokenLinha(rs.getLong("id"), rs.getLong("conta_id"),
                rs.getString("finalidade"), rs.getTimestamp("expira_em").toInstant(),
                rs.getTimestamp("consumido_em") != null, rs.getTimestamp("revogado_em") != null,
                rs.getString("estado"), rs.getString("senha_hash")), digest);
        TokenLinha token = tokensEncontrados.stream().findFirst().orElse(null);
        if (token == null || !"RECUPERACAO".equals(token.finalidade()) || token.consumido()
                || token.revogado() || !token.expiraEm().isAfter(Instant.now()) || !"ATIVA".equals(token.estado())) {
            throw new ResponseStatusException(HttpStatus.GONE, "O link de recuperação é inválido ou expirou.");
        }
        if (senhaEncoder.matches(request.novaSenha(), token.senhaHash())) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "A nova senha deve ser diferente da senha atual.");
        }

        jdbc.update("""
                UPDATE public.contas_portal SET senha_hash = ?, versao = versao + 1,
                    atualizada_em = CURRENT_TIMESTAMP
                WHERE id = ? AND estado = 'ATIVA'
                """, senhaEncoder.encode(request.novaSenha()), token.contaId());
        int consumido = jdbc.update("""
                UPDATE public.tokens_conta_portal SET consumido_em = CURRENT_TIMESTAMP
                WHERE id = ? AND finalidade = 'RECUPERACAO'
                  AND consumido_em IS NULL AND revogado_em IS NULL AND expira_em > CURRENT_TIMESTAMP
                """, token.id());
        if (consumido != 1) throw new ResponseStatusException(HttpStatus.GONE,
                "O link de recuperação é inválido ou expirou.");
        jdbc.update("""
                UPDATE public.tokens_conta_portal SET revogado_em = CURRENT_TIMESTAMP
                WHERE conta_id = ? AND finalidade = 'RECUPERACAO' AND id <> ?
                  AND consumido_em IS NULL AND revogado_em IS NULL
                """, token.contaId(), token.id());
        jdbc.update("""
                UPDATE public.sessoes_portal SET revogada_em = CURRENT_TIMESTAMP
                WHERE conta_id = ? AND revogada_em IS NULL
                """, token.contaId());
        jdbc.update("""
                INSERT INTO public.auditoria_portal (conta_id, ator_tipo, ator_id, acao, resultado, criado_em)
                VALUES (?, 'CLIENTE', ?, 'SENHA_REDEFINIDA', 'SUCESSO', CURRENT_TIMESTAMP)
                """, token.contaId(), token.contaId());
    }

    private boolean limiteAtingido(String email, String endereco) {
        boolean bloqueado = false;
        for (String sujeito : List.of(
                tokens.hmac("RECUPERACAO_EMAIL", email),
                tokens.hmac("RECUPERACAO_IP", endereco == null || endereco.isBlank() ? "unknown" : endereco.trim()))) {
            Boolean acimaDoLimite = jdbc.queryForObject("""
                    INSERT INTO public.tentativas_portal
                        (finalidade, sujeito_digest, janela_inicio, tentativas, atualizada_em)
                    VALUES ('RECUPERACAO', ?, CURRENT_TIMESTAMP, 1, CURRENT_TIMESTAMP)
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
                    RETURNING COALESCE(bloqueada_ate > CURRENT_TIMESTAMP, false) AND tentativas > ?
                    """, Boolean.class, sujeito, janelaSegundos, janelaSegundos, janelaSegundos,
                    maxTentativas, janelaSegundos, maxTentativas);
            bloqueado |= Boolean.TRUE.equals(acimaDoLimite);
        }
        return bloqueado;
    }

    private String normalizar(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private record ContaLinha(long id, String nome) { }

    private record TokenLinha(long id, long contaId, String finalidade, Instant expiraEm,
                              boolean consumido, boolean revogado, String estado, String senhaHash) { }
}
