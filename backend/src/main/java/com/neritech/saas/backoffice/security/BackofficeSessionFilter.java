package com.neritech.saas.backoffice.security;

import com.neritech.saas.backoffice.service.BackofficeAuthService;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

public class BackofficeSessionFilter extends OncePerRequestFilter {
    public static final String COOKIE = "BACKOFFICE_SESSION";
    private final BackofficeTokenService tokens;
    private final BackofficeAuthService authService;
    private final JdbcTemplate banco;
    @Value("${neritech.backoffice.allowed-origin:http://localhost:3001}")
    private String origemPermitida;

    public BackofficeSessionFilter(BackofficeTokenService tokens, @Lazy BackofficeAuthService authService,
                                   JdbcTemplate banco) {
        this.tokens = tokens;
        this.authService = authService;
        this.banco = banco;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = pathWithoutContext(request);
        return request.getMethod().equalsIgnoreCase("OPTIONS")
                || !(path.equals("/v1/backoffice") || path.startsWith("/v1/backoffice/"));
    }

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request, @NonNull HttpServletResponse response,
                                    @NonNull FilterChain chain) throws ServletException, IOException {
        if (!metodoSeguro(request.getMethod()) && !origemValida(request)) {
            response.sendError(HttpServletResponse.SC_FORBIDDEN, "Origem da requisição administrativa não permitida");
            return;
        }
        if (pathWithoutContext(request).equals("/v1/backoffice/auth/login")) {
            chain.doFilter(request, response);
            return;
        }
        String token = tokenDaRequisicao(request);
        if (token == null) {
            chain.doFilter(request, response);
            return;
        }
        Claims claims;
        long administradorId;
        UUID sessaoId;
        String email;
        try {
            claims = tokens.validar(token);
            administradorId = ((Number) claims.get("administradorId")).longValue();
            sessaoId = UUID.fromString(claims.get("sessaoId", String.class));
            email = claims.getSubject();
        } catch (RuntimeException tokenInvalido) {
            SecurityContextHolder.clearContext();
            chain.doFilter(request, response);
            return;
        }
        List<Long> resultado = banco.query("""
                select s.administrador_id from sessoes_backoffice s
                join administradores_plataforma a on a.id = s.administrador_id
                where s.id = ? and s.token_hash = ? and s.revogada_em is null
                  and s.expira_em > current_timestamp and a.ativo = true
                  and a.id = ? and lower(a.email) = lower(?)
                """, (rs, row) -> rs.getLong(1), sessaoId, tokens.hashToken(token), administradorId, email);
        if (!resultado.isEmpty()) {
            banco.update("update sessoes_backoffice set ultimo_uso_em = current_timestamp where id = ?", sessaoId);
            BackofficeIdentity identidade = authService.carregarIdentidade(administradorId);
            List<SimpleGrantedAuthority> autoridades = new ArrayList<>();
            identidade.perfis().forEach(perfil -> autoridades.add(new SimpleGrantedAuthority("ROLE_" + perfil)));
            identidade.permissoes().forEach(permissao -> autoridades.add(new SimpleGrantedAuthority(permissao)));
            var autenticacao = new UsernamePasswordAuthenticationToken(identidade, null, autoridades);
            SecurityContextHolder.getContext().setAuthentication(autenticacao);
        }
        chain.doFilter(request, response);
    }

    private boolean origemValida(HttpServletRequest request) {
        String origin = request.getHeader("Origin");
        if (origin == null) return false;
        return Arrays.stream(origemPermitida.split(","))
                .map(String::trim).anyMatch(origin::equalsIgnoreCase);
    }

    private boolean metodoSeguro(String method) {
        return List.of("GET", "HEAD", "OPTIONS").contains(method.toUpperCase());
    }

    private String tokenDaRequisicao(HttpServletRequest request) {
        String authorization = request.getHeader("Authorization");
        if (authorization != null && authorization.startsWith("Bearer ")) return authorization.substring(7);
        Cookie[] cookies = request.getCookies();
        if (cookies == null) return null;
        return Arrays.stream(cookies).filter(cookie -> COOKIE.equals(cookie.getName()))
                .map(Cookie::getValue).findFirst().orElse(null);
    }

    private String pathWithoutContext(HttpServletRequest request) {
        String path = request.getRequestURI();
        String contextPath = request.getContextPath();
        return !contextPath.isEmpty() && path.startsWith(contextPath)
                ? path.substring(contextPath.length()) : path;
    }
}
