package com.neritech.saas.empresa.service;

import com.neritech.saas.empresa.domain.AssinaturaEmpresa;
import com.neritech.saas.empresa.domain.Empresa;
import com.neritech.saas.empresa.domain.enums.StatusAssinatura;
import com.neritech.saas.empresa.repository.AssinaturaEmpresaRepository;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.trial.service.TrialPolicy;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.List;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AutorizacaoAssinaturaServiceTest {

    @Mock AssinaturaEmpresaRepository assinaturaRepository;
    @Mock EmpresaRepository empresaRepository;
    @InjectMocks AutorizacaoAssinaturaService service;

    @Test
    void blocksWritesAfterTrialExpiration() {
        Empresa empresa = new Empresa();
        AssinaturaEmpresa assinatura = new AssinaturaEmpresa();
        assinatura.setStatus(StatusAssinatura.TESTE);
        assinatura.setTrialEndsAt(TrialPolicy.now().minusMinutes(1));
        when(empresaRepository.findById(7L)).thenReturn(Optional.of(empresa));
        when(assinaturaRepository.findFirstByEmpresaIdOrderByDataFimDesc(7L)).thenReturn(Optional.of(assinatura));

        var decision = service.avaliar(7L, "POST", "/v1/ordens-servico", null);

        assertThat(decision.permitido()).isFalse();
        assertThat(decision.httpStatus()).isEqualTo(402);
    }

    @Test
    void allowsReadsAndEssentialPaymentRoutesAfterTrialExpiration() {
        assertThat(service.avaliar(7L, "GET", "/v1/ordens-servico", null).permitido()).isTrue();
        assertThat(service.avaliar(7L, "POST", "/v1/assinatura/checkout", null).permitido()).isTrue();
        verifyNoInteractions(empresaRepository, assinaturaRepository);
    }

    @Test
    void allowsWritesDuringActiveTrialAndInsidePastDueGrace() {
        Empresa empresa = new Empresa();
        AssinaturaEmpresa assinatura = new AssinaturaEmpresa();
        assinatura.setStatus(StatusAssinatura.TESTE);
        assinatura.setTrialEndsAt(TrialPolicy.now().plusDays(1));
        when(empresaRepository.findById(7L)).thenReturn(Optional.of(empresa));
        when(assinaturaRepository.findFirstByEmpresaIdOrderByDataFimDesc(7L)).thenReturn(Optional.of(assinatura));
        assertThat(service.avaliar(7L, "POST", "/v1/clientes", null).permitido()).isTrue();

        assinatura.setStatus(StatusAssinatura.ATRASADO);
        assinatura.setGracePeriodEndsAt(TrialPolicy.now().plusDays(1));
        assertThat(service.avaliar(7L, "POST", "/v1/clientes", null).permitido()).isTrue();
    }

    @Test
    void administrativeSuspensionOverridesInternalBillingExemption() {
        Empresa empresa = new Empresa();
        empresa.setIsencaoCobrancaInterna(true);
        empresa.setBloqueioComercialAdmin(true);
        when(empresaRepository.findById(7L)).thenReturn(Optional.of(empresa));

        var decision = service.avaliar(7L, "POST", "/v1/clientes", null);

        assertThat(decision.permitido()).isFalse();
        assertThat(decision.httpStatus()).isEqualTo(402);
        verify(empresaRepository).findById(7L);
        verifyNoInteractions(assinaturaRepository);
    }

    @Test
    void platformAdministratorCanManageBillingButDoesNotBypassWorkshopEntitlement() {
        var platformAdmin = new UsernamePasswordAuthenticationToken("platform-admin", "",
                List.of(new SimpleGrantedAuthority("ADMIN_PLATAFORMA")));

        assertThat(service.avaliar(7L, "POST", "/v1/admin/assinaturas/eventos/evt_1/reprocessar", platformAdmin).permitido()).isTrue();
        var workshopWrite = service.avaliar(7L, "POST", "/v1/clientes", platformAdmin);
        assertThat(workshopWrite.permitido()).isFalse();
        assertThat(workshopWrite.httpStatus()).isEqualTo(402);
        verify(assinaturaRepository).findFirstByEmpresaIdOrderByDataFimDesc(7L);
    }
}
