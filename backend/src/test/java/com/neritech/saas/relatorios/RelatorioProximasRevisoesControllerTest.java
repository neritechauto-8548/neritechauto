package com.neritech.saas.relatorios;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.domain.Empresa;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.controller.RelatorioProximasRevisoesController;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.ArgumentCaptor;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;

@ExtendWith(MockitoExtension.class)
class RelatorioProximasRevisoesControllerTest {
    @Mock NamedParameterJdbcTemplate jdbc;
    @Mock EmpresaRepository empresas;
    @InjectMocks RelatorioProximasRevisoesController controller;

    @BeforeEach
    void configurarTenant() {
        TenantContext.setCurrentTenant(12L);
    }

    @AfterEach
    void limparTenant() {
        TenantContext.clear();
    }

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void retornaOpcoesDaEmpresaAutenticada() {
        Empresa empresa = new Empresa();
        empresa.setNomeFantasia("NERITECH TESTE");
        when(empresas.findById(12L)).thenReturn(Optional.of(empresa));
        when(jdbc.query(anyString(), anyMap(), any(RowMapper.class))).thenReturn(List.of());

        var resultado = controller.opcoes();

        assertEquals(12L, resultado.empresaId());
        assertEquals("NERITECH TESTE", resultado.empresaNome());
        assertEquals(List.of(), resultado.clientes());
        assertEquals(List.of(), resultado.montadoras());
        assertEquals(List.of(), resultado.modelos());
        ArgumentCaptor<String> consultas = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<java.util.Map> parametros = ArgumentCaptor.forClass(java.util.Map.class);
        verify(jdbc, times(3)).query(consultas.capture(), parametros.capture(), any(RowMapper.class));
        assertTrue(consultas.getAllValues().stream().allMatch(sql -> sql.contains("empresa_id=:empresa")));
        assertTrue(parametros.getAllValues().stream().allMatch(args -> Long.valueOf(12L).equals(args.get("empresa"))));
        verify(empresas).findById(12L);
    }
}
