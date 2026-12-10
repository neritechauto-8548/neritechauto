package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeAssinaturaResumo;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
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

@ExtendWith(MockitoExtension.class)
class BackofficeAssinaturasControllerTest {
    @InjectMocks BackofficeAssinaturasController controller;
    @Mock JdbcTemplate banco;

    @Test
    void rejeitaPaginaInvalidaAntesDeConsultarOBanco() {
        assertThatThrownBy(() -> controller.listar("", "TODAS", "RECENTES", -1, 25))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(banco);
    }

    @Test
    void rejeitaSituacaoDesconhecidaAntesDeConsultarOBanco() {
        assertThatThrownBy(() -> controller.listar("", "NAO_EXISTE", "RECENTES", 0, 25))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(banco);
    }

    @Test
    void retornaAssinaturaPaginadaComEstadoInternoEStripe() {
        when(banco.queryForObject(anyString(), eq(Long.class), any(Object[].class))).thenReturn(1L);
        var assinatura = new BackofficeAssinaturaResumo(71, 42, "Oficina QA", "12.345.678/0001-99",
                "qa@example.test", "Topada Plus", "ATIVO", "active", "ATIVA", "MENSAL", "BRL",
                new BigDecimal("189.90"), LocalDate.of(2026, 12, 15), "sub_qa_71", false);
        doReturn(List.of(assinatura)).when(banco).query(anyString(), any(RowMapper.class), any(Object[].class));

        var resposta = controller.listar("Oficina", "ATIVA", "NOME", 0, 25);

        assertThat(resposta.totalItens()).isEqualTo(1);
        assertThat(resposta.itens()).containsExactly(assinatura);
        assertThat(resposta.itens().getFirst().statusStripe()).isEqualTo("active");

        ArgumentCaptor<String> sql = ArgumentCaptor.forClass(String.class);
        verify(banco).queryForObject(sql.capture(), eq(Long.class), any(Object[].class));
        assertThat(sql.getValue()).contains("p.moeda moeda").doesNotContain("a.moeda");
    }
}
