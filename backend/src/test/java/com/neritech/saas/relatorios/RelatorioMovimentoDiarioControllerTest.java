package com.neritech.saas.relatorios;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.relatorios.controller.RelatorioMovimentoDiarioController;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;

class RelatorioMovimentoDiarioControllerTest {
    @AfterEach void limpar() { TenantContext.clear(); }
    @Test @SuppressWarnings({"unchecked", "rawtypes"})
    void opcoesUsamEmpresaDaSessaoEmTodasAsConsultas() {
        var jdbc = mock(NamedParameterJdbcTemplate.class);
        when(jdbc.queryForList(anyString(), anyMap(), eq(String.class))).thenReturn(List.of("12345678"));
        when(jdbc.query(anyString(), anyMap(), any(RowMapper.class))).thenReturn(List.of());
        TenantContext.setCurrentTenant(12L);
        var empresas=mock(com.neritech.saas.empresa.repository.EmpresaRepository.class);
        var empresa=new com.neritech.saas.empresa.domain.Empresa();empresa.setNomeFantasia("Empresa teste");
        when(empresas.findById(12L)).thenReturn(java.util.Optional.of(empresa));
        var resultado = new RelatorioMovimentoDiarioController(jdbc, empresas, null).opcoes();
        assertEquals("Empresa teste",resultado.empresaNome());
        verify(empresas).findById(12L);
        assertEquals(12L, resultado.empresaId());
        assertEquals(List.of("12345678"), resultado.ncms());
        ArgumentCaptor<String> sql = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Map> args = ArgumentCaptor.forClass(Map.class);
        verify(jdbc).queryForList(sql.capture(), args.capture(), eq(String.class));
        verify(jdbc, times(2)).query(sql.capture(), args.capture(), any(RowMapper.class));
        assertTrue(sql.getAllValues().stream().allMatch(s -> s.contains("empresa_id=:empresa")));
        assertTrue(args.getAllValues().stream().allMatch(m -> Long.valueOf(12L).equals(m.get("empresa"))));
    }
}
