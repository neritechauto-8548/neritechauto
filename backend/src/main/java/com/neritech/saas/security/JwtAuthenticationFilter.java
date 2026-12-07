package com.neritech.saas.security;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.common.audit.AuthenticatedActor;
import com.neritech.saas.empresa.service.AutorizacaoAssinaturaService;
import com.neritech.saas.gestaoUsuarios.repository.SessaoUsuarioRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserDetailsService userDetailsService;
    private final SessaoUsuarioRepository sessaoUsuarioRepository;
    private final AutorizacaoAssinaturaService autorizacaoAssinaturaService;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String contextPath = request.getContextPath();
        return request.getRequestURI().startsWith(contextPath + "/v1/portal/");
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {
        final String authHeader = request.getHeader("Authorization");
        final String jwt;
        final String userEmail;
        Long validatedEmpresaId = null;
        Long validatedUserId = null;

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            try {
                filterChain.doFilter(request, response);
            } finally {
                // Fluxos públicos (inclusive login/refresh) também podem definir
                // TenantContext no serviço; nunca reutilizar esse valor na thread.
                TenantContext.clear();
            }
            return;
        }

        jwt = authHeader.substring(7);
        
        try {
            // Extract email and tenant from token
            userEmail = jwtService.extractUsername(jwt);
            
            // O claim da empresa só pode entrar no contexto após validar JWT,
            // sessão ativa e pertencimento real do usuário ao tenant.
            Long empresaId = jwtService.extractClaim(jwt, claims -> claims.get("empresaId", Long.class));

            if (userEmail != null && empresaId != null && empresaId > 0
                    && SecurityContextHolder.getContext().getAuthentication() == null) {
                UserDetails userDetails = this.userDetailsService.loadUserByUsername(userEmail);

                var sessaoValida = jwtService.isTokenValid(jwt, userDetails)
                        ? sessaoUsuarioRepository.findByTokenSessao(jwt)
                            .filter(sessao -> Boolean.TRUE.equals(sessao.getAtivo())
                                    && empresaId.equals(sessao.getEmpresaId())
                                    && sessao.getUsuario() != null
                                    && empresaId.equals(sessao.getUsuario().getEmpresaId())
                                    && userEmail.equalsIgnoreCase(sessao.getUsuario().getEmail()))
                            .orElse(null)
                        : null;
                if (sessaoValida != null) {
                    TenantContext.setCurrentTenant(empresaId);
                    validatedEmpresaId = empresaId;
                    validatedUserId = sessaoValida.getUsuario().getId();
                    UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                            userDetails,
                            null,
                            userDetails.getAuthorities()
                    );
                    if (validatedUserId != null) {
                        authToken.setDetails(new AuthenticatedActor(validatedUserId));
                    }
                    SecurityContextHolder.getContext().setAuthentication(authToken);
                }
            }
        } catch (Exception e) {
            // If token is invalid, we just ignore it and let the request continue
            // SecurityConfig will handle whether the request is allowed or not
            logger.debug("Falha na validação da sessão: " + e.getClass().getSimpleName());
        }
        
        try {
            if (validatedEmpresaId != null) {
                var decisao = autorizacaoAssinaturaService.avaliar(validatedEmpresaId,
                        request.getMethod(), request.getServletPath(),
                        SecurityContextHolder.getContext().getAuthentication());
                if (!decisao.permitido()) {
                    response.sendError(decisao.httpStatus(), decisao.mensagem());
                    return;
                }
            }
            filterChain.doFilter(request, response);
        } finally {
            // Clear tenant context after request
            TenantContext.clear();
        }
    }

}
