package com.neritech.saas.empresa.service;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.AssinaturaEmpresaRepository;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.empresa.repository.PlanoAssinaturaRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StripeCheckoutServiceTest {
    @Mock EmpresaRepository empresas;
    @Mock AssinaturaEmpresaRepository assinaturas;
    @Mock PlanoAssinaturaRepository planos;
    @Mock UsuarioRepository usuarios;
    @Mock StripeClienteService clientes;
    @Mock StripeService stripe;
    @Mock StripeCatalogoService catalogo;
    @InjectMocks StripeCheckoutService checkout;

    @AfterEach
    void limparEmpresa() {
        TenantContext.clear();
    }

    @Test
    void recusaContratacaoAnualAntesDeConsultarOCatalogoOuCriarCheckout() {
        TenantContext.setCurrentTenant(10L);
        when(stripe.isConfigured()).thenReturn(true);

        assertThatThrownBy(() -> checkout.criar(10L, new StripeCheckoutService.CheckoutRequest(2L, "ANUAL")))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        falha -> org.assertj.core.api.Assertions.assertThat(falha.getStatusCode())
                                .isEqualTo(HttpStatus.BAD_REQUEST));
        verifyNoInteractions(empresas, assinaturas, planos, usuarios, clientes, catalogo);
    }
}
