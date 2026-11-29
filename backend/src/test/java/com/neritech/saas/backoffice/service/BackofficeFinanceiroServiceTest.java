package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.dto.BackofficeFinanceiroItem;
import com.neritech.saas.backoffice.dto.BackofficeFinanceiroResumo;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.http.HttpStatus.BAD_REQUEST;

@ExtendWith(MockitoExtension.class)
class BackofficeFinanceiroServiceTest {
    @InjectMocks BackofficeFinanceiroService service;
    @Mock JdbcTemplate banco;

    @Test
    void rejeitaMoedaInvalidaEPeriodoInvertidoSemConsultarBanco() {
        assertThatThrownBy(() -> service.listar(0, 25, "", null, "BRL?", null, null))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        erro -> assertThat(erro.getStatusCode()).isEqualTo(BAD_REQUEST));
        assertThatThrownBy(() -> service.listar(0, 25, "", null, null,
                LocalDate.parse("2026-02-01"), LocalDate.parse("2026-01-01")))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        erro -> assertThat(erro.getStatusCode()).isEqualTo(BAD_REQUEST));
        verifyNoInteractions(banco);
    }

    @Test
    void filtraPagamentosSemSomarMoedasOuUsarValoresEstimados() {
        when(banco.queryForObject(anyString(), eq(Long.class), any(Object[].class))).thenReturn(1L);
        doReturn(List.<BackofficeFinanceiroItem>of()).when(banco).query(anyString(), any(RowMapper.class), any(Object[].class));

        var resultado = service.listar(0, 25, "Oficina", "pago", "brl",
                LocalDate.parse("2026-01-01"), LocalDate.parse("2026-01-31"));

        assertThat(resultado.totalItens()).isEqualTo(1);
        ArgumentCaptor<String> sql = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Object[]> argumentos = ArgumentCaptor.forClass(Object[].class);
        verify(banco).queryForObject(sql.capture(), eq(Long.class), argumentos.capture());
        assertThat(sql.getValue()).contains("p.status = ?", "p.moeda = ?", "p.atualizado_em >= ?", "p.atualizado_em < ?");
        assertThat(argumentos.getValue()[0]).isEqualTo("%oficina%");
        assertThat(argumentos.getValue()).contains("PAGO", "BRL");
    }

    @Test
    void resumoAgrupaSeparadamentePorMoeda() {
        when(banco.queryForObject(anyString(), eq(Long.class), any(Object[].class))).thenReturn(2L);
        doReturn(List.<BackofficeFinanceiroResumo.MoedaResumo>of()).when(banco)
                .query(anyString(), any(RowMapper.class), any(Object[].class));

        var resultado = service.resumir("", null, null, null, null);

        assertThat(resultado.quantidade()).isEqualTo(2);
        assertThat(resultado.porMoeda()).isEmpty();
    }
}
