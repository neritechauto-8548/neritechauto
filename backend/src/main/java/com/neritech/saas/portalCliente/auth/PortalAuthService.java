package com.neritech.saas.portalCliente.auth;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import jakarta.annotation.PostConstruct;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class PortalAuthService {
    private final JdbcTemplate jdbc;
    private final PasswordEncoder senhaEncoder;
    private final PortalTokens tokens;
    private final PortalLoginRateLimiter rateLimiter;
    private final long inatividadeSegundos;
    private final long duracaoAbsolutaSegundos;
    private String hashSenhaInexistente;

    public PortalAuthService(JdbcTemplate jdbc,
            @Qualifier("portalPasswordEncoder") PasswordEncoder senhaEncoder,
            PortalTokens tokens,
            PortalLoginRateLimiter rateLimiter,
            @Value("${neritech.portal.sessao.inatividade-segundos:1800}") long inatividadeSegundos,
            @Value("${neritech.portal.sessao.absoluta-segundos:43200}") long duracaoAbsolutaSegundos) {
        this.jdbc = jdbc;
        this.senhaEncoder = senhaEncoder;
        this.tokens = tokens;
        this.rateLimiter = rateLimiter;
        this.inatividadeSegundos = Math.max(300, inatividadeSegundos);
        this.duracaoAbsolutaSegundos = Math.max(this.inatividadeSegundos, duracaoAbsolutaSegundos);
    }

    @PostConstruct
    void prepararHashNeutro() {
        hashSenhaInexistente = senhaEncoder.encode(UUID.randomUUID().toString());
    }

    @Transactional
    public PortalLoginServidorResposta login(PortalLoginRequest request, String endereco) {
        String email = normalizarEmail(request.email());
        if (rateLimiter.bloqueado(email, endereco)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Muitas tentativas. Aguarde antes de tentar novamente.");
        }

        List<ContaLinha> contas = jdbc.query("""
                SELECT id, email_normalizado, nome, telefone, senha_hash, estado, versao
                FROM public.contas_portal WHERE email_normalizado = ?
                """, (rs, row) -> new ContaLinha(rs.getLong("id"), rs.getString("email_normalizado"),
                rs.getString("nome"), rs.getString("telefone"), rs.getString("senha_hash"),
                rs.getString("estado"), rs.getLong("versao")), email);

        ContaLinha conta = contas.stream().findFirst().orElse(null);
        String hash = conta == null ? hashSenhaInexistente : conta.senhaHash();
        boolean credencialValida = senhaEncoder.matches(request.senha(), hash);
        if (conta == null || !credencialValida || !"ATIVA".equals(conta.estado())) {
            rateLimiter.registrarFalha(email, endereco);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "E-mail ou senha inválidos.");
        }

        rateLimiter.limparEmail(email);
        return criarSessao(conta);
    }

    @Transactional
    public PortalPrincipal autenticar(String credencial) {
        if (credencial == null || credencial.length() < 32 || credencial.length() > 256) return null;
        String digest = tokens.digest(credencial);
        List<PortalPrincipal> principals = jdbc.query("""
                SELECT s.id AS sessao_id, c.id AS conta_id, c.email_normalizado
                FROM public.sessoes_portal s
                JOIN public.contas_portal c ON c.id = s.conta_id
                WHERE s.credencial_digest = ? AND s.revogada_em IS NULL
                  AND s.expira_em > CURRENT_TIMESTAMP
                  AND s.ultimo_acesso_em > CURRENT_TIMESTAMP - (? * INTERVAL '1 second')
                  AND c.estado = 'ATIVA'
                """, (rs, row) -> new PortalPrincipal(rs.getLong("conta_id"), rs.getLong("sessao_id"),
                rs.getString("email_normalizado"), digest), digest, inatividadeSegundos);
        PortalPrincipal principal = principals.stream().findFirst().orElse(null);
        if (principal == null) return null;
        jdbc.update("UPDATE public.sessoes_portal SET ultimo_acesso_em = CURRENT_TIMESTAMP WHERE id = ? AND revogada_em IS NULL",
                principal.sessaoId());
        return principal;
    }

    @Transactional
    public PortalLoginServidorResposta criarSessaoPorConta(long contaId) {
        ContaLinha conta = jdbc.query("""
                SELECT id, email_normalizado, nome, telefone, senha_hash, estado, versao
                FROM public.contas_portal WHERE id = ? AND estado = 'ATIVA'
                """, (rs, row) -> new ContaLinha(rs.getLong("id"), rs.getString("email_normalizado"),
                rs.getString("nome"), rs.getString("telefone"), rs.getString("senha_hash"),
                rs.getString("estado"), rs.getLong("versao")), contaId).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                        "Não foi possível iniciar a sessão da conta."));
        return criarSessao(conta);
    }

    @Transactional
    public void logout(PortalPrincipal principal) {
        jdbc.update("""
                UPDATE public.sessoes_portal SET revogada_em = CURRENT_TIMESTAMP
                WHERE id = ? AND credencial_digest = ? AND revogada_em IS NULL
                """, principal.sessaoId(), principal.credencialDigest());
        registrarAuditoria(principal.contaId(), "LOGOUT", "SUCESSO");
    }

    @Transactional(readOnly = true)
    public PortalSessaoResposta consultarSessao(PortalPrincipal principal) {
        ContaLinha conta = jdbc.queryForObject("""
                SELECT c.id, c.email_normalizado, c.nome, c.telefone, c.estado, c.versao, s.expira_em
                FROM public.contas_portal c
                JOIN public.sessoes_portal s ON s.conta_id = c.id
                WHERE c.id = ? AND s.id = ? AND s.credencial_digest = ?
                  AND s.revogada_em IS NULL AND s.expira_em > CURRENT_TIMESTAMP
                  AND s.ultimo_acesso_em > CURRENT_TIMESTAMP - (? * INTERVAL '1 second')
                  AND c.estado = 'ATIVA'
                """, (rs, row) -> new ContaLinha(rs.getLong("id"), rs.getString("email_normalizado"),
                rs.getString("nome"), rs.getString("telefone"), null, rs.getString("estado"), rs.getLong("versao"),
                rs.getTimestamp("expira_em").toInstant()), principal.contaId(), principal.sessaoId(),
                principal.credencialDigest(), inatividadeSegundos);

        List<PortalOficinaResposta> oficinas = jdbc.query("""
                SELECT v.id::text AS vinculo_id,
                       COALESCE(NULLIF(BTRIM(e.nome_fantasia), ''), NULLIF(BTRIM(e.razao_social), ''), 'Oficina autorizada') AS nome,
                       COALESCE(NULLIF(BTRIM(e.celular_responsavel), ''), NULLIF(BTRIM(e.telefone), '')) AS telefone,
                       v.estado
                FROM public.vinculos_portal v
                JOIN public.empresa e ON e.id = v.empresa_id
                WHERE v.conta_id = ? AND v.estado IN ('ATIVO', 'SUSPENSO') AND e.ativo = true
                ORDER BY nome, v.id
                """, (rs, row) -> new PortalOficinaResposta(rs.getString("vinculo_id"), rs.getString("nome"),
                rs.getString("telefone"), rs.getString("estado")), principal.contaId());

        return new PortalSessaoResposta(new PortalContaResposta(Long.toString(conta.id()), conta.nome(),
                conta.email(), conta.telefone(), conta.estado(), conta.versao()), conta.expiraEm(), oficinas);
    }

    private PortalLoginServidorResposta criarSessao(ContaLinha conta) {
        String credencial = tokens.gerar();
        Instant expiracao = Instant.now().plusSeconds(duracaoAbsolutaSegundos);
        jdbc.update("""
                INSERT INTO public.sessoes_portal
                    (conta_id, credencial_digest, criada_em, ultimo_acesso_em, expira_em)
                VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, ?)
                """, conta.id(), tokens.digest(credencial), java.sql.Timestamp.from(expiracao));
        registrarAuditoria(conta.id(), "LOGIN", "SUCESSO");
        PortalPrincipal principal = autenticar(credencial);
        if (principal == null) throw new IllegalStateException("A sessão do Portal não foi validada após a criação.");
        return new PortalLoginServidorResposta(credencial, consultarSessao(principal));
    }

    private void registrarAuditoria(Long contaId, String acao, String resultado) {
        jdbc.update("""
                INSERT INTO public.auditoria_portal (conta_id, ator_tipo, ator_id, acao, resultado, criado_em)
                VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                """, contaId, contaId == null ? "SISTEMA" : "CLIENTE", contaId, acao, resultado);
    }

    private String normalizarEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private record ContaLinha(long id, String email, String nome, String telefone, String senhaHash,
                              String estado, long versao, Instant expiraEm) {
        private ContaLinha(long id, String email, String nome, String telefone, String senhaHash,
                           String estado, long versao) {
            this(id, email, nome, telefone, senhaHash, estado, versao, null);
        }
    }
}
