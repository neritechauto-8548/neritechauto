package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.security.BackofficeIdentity;
import com.neritech.saas.backoffice.security.BackofficeTokenService;
import com.neritech.saas.config.EnvironmentConfigurationGuard;
import lombok.RequiredArgsConstructor;
import org.springframework.core.env.Environment;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;
import java.util.ArrayDeque;
import java.util.concurrent.ConcurrentHashMap;
import java.util.Map;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

@Service
@RequiredArgsConstructor
public class BackofficeAuthService {
    private static final String LOGIN_INVALIDO = "E-mail, senha ou código de verificação inválido.";
    private static final Map<String, ArrayDeque<Instant>> TENTATIVAS_POR_IP = new ConcurrentHashMap<>();
    private final JdbcTemplate banco;
    private final PasswordEncoder codificador;
    private final BackofficeMfaService mfa;
    private final BackofficeTokenService tokens;
    private final Environment ambiente;
    @Value("${neritech.backoffice.audit-hmac-chave:}")
    private String chaveAuditoria;

    @Transactional(noRollbackFor = ResponseStatusException.class)
    public LoginResult entrar(String email, String senha, String codigoMfa, String ip, String userAgent) {
        boolean semMfa = codigoMfa == null && permiteLoginDevSemMfa(email, ip);
        if (codigoMfa == null && !semMfa) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe o código do seu aplicativo autenticador.");
        }
        limitarTentativas(ip);
        AdminRow admin;
        try {
            admin = banco.queryForObject("""
                    select id, nome, email, senha_hash, segredo_mfa_cifrado, ativo, falhas_login, bloqueado_ate
                    from administradores_plataforma where lower(email) = lower(?) for update
                    """, (rs, n) -> new AdminRow(rs.getLong("id"), rs.getString("nome"), rs.getString("email"),
                    rs.getString("senha_hash"), rs.getString("segredo_mfa_cifrado"), rs.getBoolean("ativo"),
                    rs.getInt("falhas_login"), rs.getTimestamp("bloqueado_ate")), email.trim());
        } catch (EmptyResultDataAccessException e) {
            registrarAuditoria(null, "LOGIN", "ADMINISTRADOR", email.trim().toLowerCase(), "NEGADO", ip, userAgent);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, LOGIN_INVALIDO);
        }

        Instant agora = Instant.now();
        if (!admin.ativo() || (admin.bloqueadoAte() != null && admin.bloqueadoAte().toInstant().isAfter(agora))) {
            registrarAuditoria(admin.id(), "LOGIN", "ADMINISTRADOR", Long.toString(admin.id()), "NEGADO", ip, userAgent);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, LOGIN_INVALIDO);
        }
        if (!codificador.matches(senha, admin.senhaHash())) {
            registrarFalha(admin, ip, userAgent);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, LOGIN_INVALIDO);
        }

        if (semMfa) {
            banco.update("""
                    update administradores_plataforma
                    set falhas_login = 0, bloqueado_ate = null,
                        ultimo_acesso = current_timestamp, atualizado_em = current_timestamp
                    where id = ? and ativo = true
                    """, admin.id());
        } else {
            validarMfaNoLogin(admin, codigoMfa, ip, userAgent);
        }

        BackofficeIdentity identidade = carregarIdentidade(admin.id());
        UUID sessaoId = UUID.randomUUID();
        String token = tokens.emitir(admin.id(), admin.email(), sessaoId);
        Instant expira = agora.plus(tokens.duracao());
        banco.update("delete from sessoes_backoffice where expira_em < current_timestamp or revogada_em is not null");
        banco.update("insert into sessoes_backoffice (id, administrador_id, token_hash, expira_em) values (?, ?, ?, ?)",
                sessaoId, admin.id(), tokens.hashToken(token), Timestamp.from(expira));
        limparTentativasIp(ip);
        registrarAuditoria(admin.id(), semMfa ? "LOGIN_DEV_SEM_MFA" : "LOGIN", "SESSAO", sessaoId.toString(), "SUCESSO", ip, userAgent);
        return new LoginResult(token, expira, identidade);
    }

    private boolean permiteLoginDevSemMfa(String email, String ip) {
        String emailAutorizado = ambiente.getProperty("neritech.backoffice.dev-login-sem-mfa-email", "");
        return !emailAutorizado.isBlank() && emailAutorizado.trim().equalsIgnoreCase(email.trim())
                && ambiente.matchesProfiles("dev & !hml & !prd & !test")
                && "127.0.0.1".equals(ip)
                && "127.0.0.1".equals(ambiente.getProperty("server.address"))
                && EnvironmentConfigurationGuard.isLocalDevDatabase(ambiente.getProperty("spring.datasource.url", ""));
    }

    private void validarMfaNoLogin(AdminRow admin, String codigoMfa, String ip, String userAgent) {
        long passoMfa;
        try {
            passoMfa = mfa.passoValido(admin.mfaCifrado(), codigoMfa);
        } catch (RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Autenticação administrativa indisponível até configurar a proteção de MFA.");
        }
        if (passoMfa < 0) {
            registrarFalha(admin, ip, userAgent);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, LOGIN_INVALIDO);
        }

        int stepAtualizado = banco.update("""
                update administradores_plataforma
                set ultimo_mfa_step = ?, falhas_login = 0, bloqueado_ate = null,
                    ultimo_acesso = current_timestamp, atualizado_em = current_timestamp
                where id = ? and ativo = true and (ultimo_mfa_step is null or ultimo_mfa_step < ?)
                """, passoMfa, admin.id(), passoMfa);
        if (stepAtualizado != 1) {
            registrarAuditoria(admin.id(), "LOGIN", "ADMINISTRADOR", Long.toString(admin.id()), "NEGADO", ip, userAgent);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, LOGIN_INVALIDO);
        }
    }

    @Transactional(readOnly = true)
    public BackofficeIdentity carregarIdentidade(long id) {
        AdminNome admin = banco.queryForObject("select id, nome, email from administradores_plataforma where id = ? and ativo = true",
                (rs, n) -> new AdminNome(rs.getLong("id"), rs.getString("nome"), rs.getString("email")), id);
        Set<String> perfis = new LinkedHashSet<>(banco.queryForList("""
                select p.codigo from perfis_backoffice p
                join administradores_perfis_backoffice ap on ap.perfil_id = p.id
                where ap.administrador_id = ? order by p.codigo
                """, String.class, id));
        Set<String> permissoes = new LinkedHashSet<>(banco.queryForList("""
                select distinct permissao.codigo from permissoes_backoffice permissao
                join perfis_permissoes_backoffice pp on pp.permissao_id = permissao.id
                join administradores_perfis_backoffice ap on ap.perfil_id = pp.perfil_id
                where ap.administrador_id = ? order by permissao.codigo
                """, String.class, id));
        return new BackofficeIdentity(admin.id(), admin.email(), admin.nome(), Set.copyOf(perfis), Set.copyOf(permissoes));
    }

    @Transactional
    public void sair(String token, BackofficeIdentity identidade, String ip, String userAgent) {
        if (token == null || token.isBlank()) return;
        banco.update("update sessoes_backoffice set revogada_em = current_timestamp where token_hash = ? and revogada_em is null",
                tokens.hashToken(token));
        registrarAuditoria(identidade.id(), "LOGOUT", "SESSAO", null, "SUCESSO", ip, userAgent);
    }

    private void registrarFalha(AdminRow admin, String ip, String userAgent) {
        int falhas = admin.falhasLogin() + 1;
        banco.update("""
                update administradores_plataforma
                set falhas_login = least(?, 10),
                    bloqueado_ate = case when ? >= 5 then current_timestamp + interval '15 minutes' else bloqueado_ate end,
                    atualizado_em = current_timestamp
                where id = ?
                """, falhas, falhas, admin.id());
        registrarAuditoria(admin.id(), "LOGIN", "ADMINISTRADOR", Long.toString(admin.id()), "NEGADO", ip, userAgent);
    }

    private void registrarAuditoria(Long administradorId, String acao, String recurso, String recursoId,
                                    String resultado, String ip, String userAgent) {
        banco.update("""
                insert into auditoria_backoffice (administrador_id, acao, recurso, recurso_id, resultado, ip_hmac, user_agent)
                values (?, ?, ?, ?, ?, ?, ?)
                """, administradorId, acao, recurso, recursoId, resultado, hmacIp(ip),
                userAgent == null ? null : userAgent.substring(0, Math.min(userAgent.length(), 300)));
    }

    private String hmacIp(String ip) {
        if (ip == null || ip.isBlank() || chaveAuditoria == null || chaveAuditoria.getBytes(StandardCharsets.UTF_8).length < 32) return null;
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(chaveAuditoria.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(ip.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            return null;
        }
    }

    private void limitarTentativas(String ip) {
        String origem = ip == null || ip.isBlank() ? "origem-desconhecida" : ip;
        Instant agora = Instant.now();
        ArrayDeque<Instant> tentativas = TENTATIVAS_POR_IP.computeIfAbsent(origem, ignorado -> new ArrayDeque<>());
        synchronized (tentativas) {
            while (!tentativas.isEmpty() && tentativas.peekFirst().isBefore(agora.minusSeconds(900))) tentativas.removeFirst();
            if (tentativas.size() >= 10) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                        "Muitas tentativas de acesso. Aguarde 15 minutos antes de tentar novamente.");
            }
            tentativas.addLast(agora);
        }
        if (TENTATIVAS_POR_IP.size() > 5000) {
            TENTATIVAS_POR_IP.entrySet().removeIf(entry -> {
                synchronized (entry.getValue()) {
                    return entry.getValue().isEmpty() || entry.getValue().peekLast().isBefore(agora.minusSeconds(900));
                }
            });
        }
    }

    private void limparTentativasIp(String ip) {
        String origem = ip == null || ip.isBlank() ? "origem-desconhecida" : ip;
        TENTATIVAS_POR_IP.remove(origem);
    }

    private record AdminRow(long id, String nome, String email, String senhaHash, String mfaCifrado,
                            boolean ativo, int falhasLogin, Timestamp bloqueadoAte) {}
    private record AdminNome(long id, String nome, String email) {}
    public record LoginResult(String token, Instant expiraEm, BackofficeIdentity identidade) {}
}
