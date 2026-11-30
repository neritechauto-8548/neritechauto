package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeDashboardMensal;
import com.neritech.saas.backoffice.dto.BackofficeDashboardResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BackofficeDashboardControllerTest {
    @InjectMocks BackofficeDashboardController controller;
    @Mock JdbcTemplate banco;

    @Test
    void retornaAsDozeCompetenciasConsultadasDoBanco() {
        BackofficeDashboardResponse indicadores = new BackofficeDashboardResponse(
                5, 4, 4, 1, 3, 0, 0, 1, 0, 1, 1,
                new BigDecimal("300.00"), new BigDecimal("3600.00"), new BigDecimal("99.00"),
                new BigDecimal("100.00"), true, List.of());
        List<BackofficeDashboardMensal> serie = List.of(
                new BackofficeDashboardMensal("2026-10", 2, new BigDecimal("50.00")),
                new BackofficeDashboardMensal("2026-11", 1, new BigDecimal("99.00")));
        when(banco.queryForObject(anyString(), org.mockito.ArgumentMatchers.<RowMapper<BackofficeDashboardResponse>>any()))
                .thenReturn(indicadores);
        when(banco.query(anyString(), org.mockito.ArgumentMatchers.<RowMapper<BackofficeDashboardMensal>>any()))
                .thenReturn(serie);

        BackofficeDashboardResponse resposta = controller.indicadores();

        assertThat(resposta.serieMensal()).containsExactlyElementsOf(serie);
        assertThat(resposta.serieMensal()).extracting(BackofficeDashboardMensal::competencia)
                .containsExactly("2026-10", "2026-11");
        verify(banco).queryForObject(anyString(), org.mockito.ArgumentMatchers.<RowMapper<BackofficeDashboardResponse>>any());
        verify(banco).query(org.mockito.ArgumentMatchers.contains("generate_series"),
                org.mockito.ArgumentMatchers.<RowMapper<BackofficeDashboardMensal>>any());
    }
}
