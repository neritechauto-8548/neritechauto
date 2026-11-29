package com.neritech.saas.empresa.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.dto.AssinaturaDTO;
import com.neritech.saas.empresa.service.AssinaturaService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AssinaturaControllerTrialTest {

    @Mock AssinaturaService assinaturaService;
    @InjectMocks AssinaturaController controller;

    @AfterEach
    void clearTenant() {
        TenantContext.clear();
    }

    @Test
    void returnsCurrentTrialStatusWithoutCreatingStripeObjects() {
        TenantContext.setCurrentTenant(7L);
        AssinaturaDTO trial = AssinaturaDTO.builder().status("TESTE_ATIVO")
                .plano("NeriTech Pro").trial(true).diasRestantesTrial(14).build();
        when(assinaturaService.status(7L)).thenReturn(trial);

        var response = controller.statusLegado(7L);

        assertThat(response).isSameAs(trial);
        assertThat(response.getStatus()).isEqualTo("TESTE_ATIVO");
        assertThat(response.isTrial()).isTrue();
        assertThat(response.getDiasRestantesTrial()).isEqualTo(14);
        verify(assinaturaService).status(7L);
    }
}
