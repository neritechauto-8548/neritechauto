package com.neritech.saas.relatorios;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.controller.RelatorioSeguradorasController;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class RelatorioSeguradorasTenantTest {
    private final NamedParameterJdbcTemplate jdbc = mock(NamedParameterJdbcTemplate.class);
    private final RelatorioSeguradorasController controller = new RelatorioSeguradorasController(
            jdbc, mock(EmpresaRepository.class), mock(JasperRelatorioService.class));

    @AfterEach void limpar() { TenantContext.clear(); }

    @Test void rejeitaRelatorioSemEmpresaAntesDeConsultarBanco() {
        TenantContext.clear();
        assertThrows(ResponseStatusException.class, controller::opcoes);
        assertThrows(ResponseStatusException.class, () -> controller.cidades("CE"));
        assertThrows(ResponseStatusException.class, () -> controller.consultar(null, null, null, null));
        verifyNoInteractions(jdbc);
    }
}
