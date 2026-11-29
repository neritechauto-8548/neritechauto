package com.neritech.saas.security;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.service.AutorizacaoAssinaturaService;
import com.neritech.saas.gestaoUsuarios.domain.SessaoUsuario;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.SessaoUsuarioRepository;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JwtAuthenticationFilterTrialTest {

    @Mock JwtService jwtService;
    @Mock UserDetailsService userDetailsService;
    @Mock SessaoUsuarioRepository sessaoUsuarioRepository;
    @Mock AutorizacaoAssinaturaService autorizacaoAssinaturaService;
    @InjectMocks JwtAuthenticationFilter filter;

    @BeforeEach
    void resetContext() {
        clearContext();
        lenient().when(autorizacaoAssinaturaService.avaliar(anyLong(), anyString(), anyString(), any(Authentication.class)))
                .thenReturn(new AutorizacaoAssinaturaService.Decisao(true, 200, ""));
    }

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
        TenantContext.clear();
    }

    @Test
    void blocksWriteApisAfterTrialExpires() throws Exception {
        setupSession();
        when(autorizacaoAssinaturaService.avaliar(eq(7L), eq("POST"), eq("/v1/ordens-servico"), any(Authentication.class)))
                .thenReturn(new AutorizacaoAssinaturaService.Decisao(false, 402, "Período de teste encerrado."));
        MockHttpServletRequest request = request("POST", "/v1/ordens-servico");
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        assertThat(response.getStatus()).isEqualTo(402);
        verify(chain, never()).doFilter(any(), any());
        verify(autorizacaoAssinaturaService).avaliar(eq(7L), eq("POST"), eq("/v1/ordens-servico"), any(Authentication.class));
    }

    @Test
    void keepsCheckoutAvailableAfterTrialExpires() throws Exception {
        setupSession();
        MockHttpServletRequest request = request("POST", "/v1/assinatura/checkout");
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        assertThat(response.getStatus()).isEqualTo(200);
        verify(chain).doFilter(request, response);
        verify(autorizacaoAssinaturaService).avaliar(eq(7L), eq("POST"), eq("/v1/assinatura/checkout"), any(Authentication.class));
    }

    private void setupSession() {
        String email = "gestor@oficina.example";
        Usuario usuario = Usuario.builder().empresaId(7L).email(email).build();
        SessaoUsuario sessao = mock(SessaoUsuario.class);
        when(sessao.getAtivo()).thenReturn(true);
        when(sessao.getEmpresaId()).thenReturn(7L);
        when(sessao.getUsuario()).thenReturn(usuario);
        when(jwtService.extractUsername("valid-token")).thenReturn(email);
        org.mockito.Mockito.doReturn(7L).when(jwtService).extractClaim(eq("valid-token"), any());
        when(userDetailsService.loadUserByUsername(email))
                .thenReturn(User.withUsername(email).password("unused").roles("ADMIN").build());
        when(jwtService.isTokenValid(eq("valid-token"), any())).thenReturn(true);
        when(sessaoUsuarioRepository.findByTokenSessao("valid-token")).thenReturn(Optional.of(sessao));
    }

    private MockHttpServletRequest request(String method, String path) {
        MockHttpServletRequest request = new MockHttpServletRequest(method, path);
        request.setServletPath(path);
        request.addHeader("Authorization", "Bearer valid-token");
        return request;
    }
}
