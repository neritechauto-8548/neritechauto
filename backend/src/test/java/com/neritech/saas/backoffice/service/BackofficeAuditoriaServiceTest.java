package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.dto.BackofficeAuditoriaItem;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.web.server.ResponseStatusException;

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
class BackofficeAuditoriaServiceTest {
    @InjectMocks BackofficeAuditoriaService service;
    @Mock JdbcTemplate banco;

    @Test
    void validaLimitesAntesDeConsultarBanco() {
        assertThatThrownBy(() -> service.listar(-1, 25, "", null, null))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        erro -> assertThat(erro.getStatusCode()).isEqualTo(BAD_REQUEST));
        assertThatThrownBy(() -> service.listar(0, 101, "", null, null))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        erro -> assertThat(erro.getStatusCode()).isEqualTo(BAD_REQUEST));
        verifyNoInteractions(banco);
    }

    @Test
    void pesquisaComFiltrosSemSelecionarOuRetornarIpBruto() {
        when(banco.queryForObject(anyString(), eq(Long.class), any(Object[].class))).thenReturn(1L);
        doReturn(List.<BackofficeAuditoriaItem>of()).when(banco).query(anyString(), any(RowMapper.class), any(Object[].class));

        var pagina = service.listar(0, 25, "cancelamento", "assinatura", "sucesso");

        assertThat(pagina.totalItens()).isEqualTo(1);
        assertThat(pagina.itens()).isEmpty();
        ArgumentCaptor<String> consulta = ArgumentCaptor.forClass(String.class);
        verify(banco).queryForObject(consulta.capture(), eq(Long.class), any(Object[].class));
        assertThat(consulta.getValue()).contains("a.recurso = ?", "a.resultado = ?", "lower(concat_ws");
        ArgumentCaptor<String> consultaDetalhe = ArgumentCaptor.forClass(String.class);
        verify(banco).query(consultaDetalhe.capture(), any(RowMapper.class), any(Object[].class));
        assertThat(consultaDetalhe.getValue()).contains("(a.ip_hmac is not null) as ip_protegido").doesNotContain("a.ip_hmac,");
    }
}
