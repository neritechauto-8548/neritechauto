package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeDashboardPonto;
import com.neritech.saas.backoffice.dto.BackofficeDashboardResponse;
import com.neritech.saas.backoffice.dto.BackofficeDashboardComparacao;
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
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.mockito.ArgumentCaptor;

@ExtendWith(MockitoExtension.class)
class BackofficeDashboardControllerTest {
    @InjectMocks BackofficeDashboardController controller;
    @Mock JdbcTemplate banco;

    @Test
    void retornaAsCompetenciasMensaisConsultadasDoBanco() {
        BackofficeDashboardResponse indicadores = new BackofficeDashboardResponse(
                5, 4, 4, 1, 3, 0, 0, 1, 0, 1, 1,
                new BigDecimal("300.00"), new BigDecimal("3600.00"), new BigDecimal("99.00"),
                new BigDecimal("100.00"), true, "MES", null, List.of());
        List<BackofficeDashboardPonto> serie = List.of(
                new BackofficeDashboardPonto("2026-10-01", 2, new BigDecimal("50.00")),
                new BackofficeDashboardPonto("2026-11-01", 1, new BigDecimal("99.00")));
        when(banco.queryForObject(contains("with ultima_assinatura"), org.mockito.ArgumentMatchers.<RowMapper<BackofficeDashboardResponse>>any()))
                .thenReturn(indicadores);
        when(banco.queryForObject(contains("cadastros_atual"), org.mockito.ArgumentMatchers.<RowMapper<BackofficeDashboardComparacao>>any()))
                .thenReturn(new BackofficeDashboardComparacao(3, 2, new BigDecimal("150"), new BigDecimal("100")));
        when(banco.query(anyString(), org.mockito.ArgumentMatchers.<RowMapper<BackofficeDashboardPonto>>any()))
                .thenReturn(serie);

        BackofficeDashboardResponse resposta = controller.indicadores("MES");

        assertThat(resposta.agrupamento()).isEqualTo("MES");
        assertThat(resposta.comparacao().novosCadastrosAnterior()).isEqualTo(2);
        assertThat(resposta.serieTemporal()).containsExactlyElementsOf(serie);
        assertThat(resposta.serieTemporal()).extracting(BackofficeDashboardPonto::competencia)
                .containsExactly("2026-10-01", "2026-11-01");
        verify(banco).queryForObject(contains("with ultima_assinatura"), org.mockito.ArgumentMatchers.<RowMapper<BackofficeDashboardResponse>>any());
        verify(banco).query(org.mockito.ArgumentMatchers.contains("generate_series"),
                org.mockito.ArgumentMatchers.<RowMapper<BackofficeDashboardPonto>>any());
    }

    @Test
    void rejeitaAgrupamentoDesconhecidoAntesDeConsultarOBanco() {
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> controller.indicadores("HORA"))
                .isInstanceOf(org.springframework.web.server.ResponseStatusException.class);
        org.mockito.Mockito.verifyNoInteractions(banco);
    }

    @Test
    void montaConsultaDiariaComJanelaDeTrintaDias() {
        when(banco.queryForObject(contains("with ultima_assinatura"), org.mockito.ArgumentMatchers.<RowMapper<BackofficeDashboardResponse>>any()))
                .thenReturn(new BackofficeDashboardResponse(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
                        BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, true, "DIA", null, List.of()));
        when(banco.query(anyString(), org.mockito.ArgumentMatchers.<RowMapper<BackofficeDashboardPonto>>any()))
                .thenReturn(List.of());
        when(banco.queryForObject(contains("cadastros_atual"), org.mockito.ArgumentMatchers.<RowMapper<BackofficeDashboardComparacao>>any()))
                .thenReturn(new BackofficeDashboardComparacao(0, 0, BigDecimal.ZERO, BigDecimal.ZERO));

        controller.indicadores("DIA");

        ArgumentCaptor<String> consulta = ArgumentCaptor.forClass(String.class);
        verify(banco).query(consulta.capture(), org.mockito.ArgumentMatchers.<RowMapper<BackofficeDashboardPonto>>any());
        assertThat(consulta.getValue()).contains("date_trunc('day'", "interval '29 day'", "interval '1 day'")
                .contains("America/Fortaleza");
    }
}
