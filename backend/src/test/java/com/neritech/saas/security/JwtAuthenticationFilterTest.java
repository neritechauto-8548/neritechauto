package com.neritech.saas.security;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.common.audit.AuthenticatedActor;
import com.neritech.saas.empresa.service.AutorizacaoAssinaturaService;
import com.neritech.saas.gestaoUsuarios.domain.SessaoUsuario;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.SessaoUsuarioRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JwtAuthenticationFilterTest {

    @Mock JwtService jwtService;
    @Mock UserDetailsService userDetailsService;
    @Mock SessaoUsuarioRepository sessaoUsuarioRepository;
    @Mock AutorizacaoAssinaturaService autorizacaoAssinaturaService;
    @Mock FilterChain filterChain;

    private final String testJwt = "jwt-de-teste";
    private final String testEmail = "admin@empresa-a.teste";

    private JwtAuthenticationFilter filtro() {
        return new JwtAuthenticationFilter(jwtService, userDetailsService, sessaoUsuarioRepository,
                autorizacaoAssinaturaService);
    }

    private void permitirAssinatura() {
        lenient().when(autorizacaoAssinaturaService.avaliar(any(Long.class), any(String.class), any(String.class),
                any(Authentication.class)))
                .thenReturn(new AutorizacaoAssinaturaService.Decisao(true, 200, ""));
    }

    private void stubValidJwt(long empresaId, boolean isValid) {
        UserDetails details = User.withUsername(testEmail)
                .password("senha-hash").authorities("ROLE_ADMIN").build();
        when(jwtService.extractUsername(testJwt)).thenReturn(testEmail);
        org.mockito.Mockito.doReturn(empresaId).when(jwtService).extractClaim(eq(testJwt), any());
        when(userDetailsService.loadUserByUsername(testEmail)).thenReturn(details);
        when(jwtService.isTokenValid(testJwt, details)).thenReturn(isValid);
    }

    private MockHttpServletRequest authenticatedRequest() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/v1/clientes");
        request.addHeader("Authorization", "Bearer " + testJwt);
        return request;
    }

    @Test
    void authenticatesOnlyWhenTokenSessionAndUserBelongToSameCompany() throws Exception {
        permitirAssinatura();
        stubValidJwt(10L, true);
        SessaoUsuario sessao = mock(SessaoUsuario.class);
        Usuario usuario = mock(Usuario.class);
        when(sessao.getAtivo()).thenReturn(true);
        when(sessao.getEmpresaId()).thenReturn(10L);
        when(sessao.getUsuario()).thenReturn(usuario);
        when(usuario.getId()).thenReturn(42L);
        when(usuario.getEmpresaId()).thenReturn(10L);
        when(usuario.getEmail()).thenReturn(testEmail);
        when(sessaoUsuarioRepository.findByTokenSessao(testJwt)).thenReturn(Optional.of(sessao));
        MockHttpServletRequest request = authenticatedRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        doAnswer(invocation -> {
            assertThat(TenantContext.getCurrentTenant()).isEqualTo(10L);
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            assertThat(authentication).isNotNull();
            assertThat(authentication.getDetails()).isEqualTo(new AuthenticatedActor(42L));
            return null;
        }).when(filterChain).doFilter(request, response);

        filtro().doFilter(request, response, filterChain);
        assertThat(TenantContext.getCurrentTenant()).isNull();
    }

    @Test
    void rejectsJwtClaimFromAnotherCompanyEvenWhenSessionIsActive() throws Exception {
        stubValidJwt(20L, true);
        SessaoUsuario sessao = mock(SessaoUsuario.class);
        when(sessao.getAtivo()).thenReturn(true);
        when(sessao.getEmpresaId()).thenReturn(10L);
        when(sessaoUsuarioRepository.findByTokenSessao(testJwt)).thenReturn(Optional.of(sessao));
        MockHttpServletRequest request = authenticatedRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        doAnswer(invocation -> {
            assertThat(TenantContext.getCurrentTenant()).isNull();
            assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
            return null;
        }).when(filterChain).doFilter(request, response);

        filtro().doFilter(request, response, filterChain);
        assertThat(TenantContext.getCurrentTenant()).isNull();
    }

    @Test
    void rejectsOldSessionAfterUserMovesToAnotherCompany() throws Exception {
        stubValidJwt(10L, true);
        SessaoUsuario sessao = mock(SessaoUsuario.class);
        Usuario usuario = mock(Usuario.class);
        when(sessao.getAtivo()).thenReturn(true);
        when(sessao.getEmpresaId()).thenReturn(10L);
        when(sessao.getUsuario()).thenReturn(usuario);
        when(usuario.getEmpresaId()).thenReturn(20L);
        when(sessaoUsuarioRepository.findByTokenSessao(testJwt)).thenReturn(Optional.of(sessao));
        MockHttpServletRequest request = authenticatedRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        doAnswer(invocation -> {
            assertThat(TenantContext.getCurrentTenant()).isNull();
            assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
            return null;
        }).when(filterChain).doFilter(request, response);

        filtro().doFilter(request, response, filterChain);
        assertThat(TenantContext.getCurrentTenant()).isNull();
    }

    @Test
    void rejectsInvalidJwtBeforeEstablishingCompanyContext() throws Exception {
        stubValidJwt(10L, false);
        MockHttpServletRequest request = authenticatedRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        doAnswer(invocation -> {
            assertThat(TenantContext.getCurrentTenant()).isNull();
            assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
            return null;
        }).when(filterChain).doFilter(request, response);

        filtro().doFilter(request, response, filterChain);
        assertThat(TenantContext.getCurrentTenant()).isNull();
    }

    @AfterEach
    void cleanup() {
        TenantContext.clear();
        SecurityContextHolder.clearContext();
    }

    @Test
    void clearsCompanyContextAfterPublicLoginWithoutJwt() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/auth/login");
        MockHttpServletResponse response = new MockHttpServletResponse();
        doAnswer(invocation -> {
            TenantContext.setCurrentTenant(42L);
            return null;
        }).when(filterChain).doFilter(request, response);

        filtro().doFilter(request, response, filterChain);
        assertThat(TenantContext.getCurrentTenant()).isNull();
    }

    @Test
    void clearsCompanyContextEvenWhenPublicRequestFails() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/auth/refresh");
        MockHttpServletResponse response = new MockHttpServletResponse();
        TenantContext.setCurrentTenant(42L);
        doThrow(new ServletException("falha na requisicao")).when(filterChain).doFilter(request, response);

        assertThatThrownBy(() -> filtro().doFilter(request, response, filterChain))
                .isInstanceOf(ServletException.class);
        assertThat(TenantContext.getCurrentTenant()).isNull();
    }
}
