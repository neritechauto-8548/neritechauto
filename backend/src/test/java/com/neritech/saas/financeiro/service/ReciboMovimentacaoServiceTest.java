package com.neritech.saas.financeiro.service;

import com.neritech.saas.financeiro.dto.ReciboEmBrancoRequest;
import com.neritech.saas.financeiro.domain.enums.TipoMovimentacao;
import com.neritech.saas.financeiro.dto.FluxoCaixaResponse;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.*;

class ReciboMovimentacaoServiceTest {

    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final JasperRelatorioService jasper = mock(JasperRelatorioService.class);
    private final FluxoCaixaService fluxoCaixa = mock(FluxoCaixaService.class);
    private final ReciboMovimentacaoService service = new ReciboMovimentacaoService(fluxoCaixa, jasper, jdbc);

    @Test
    void reciboDuasViasUsaFuncionarioDaEmpresaEEmiteAsDuasVias() {
        prepararEmpresa();
        when(fluxoCaixa.findById(42L, 7L)).thenReturn(movimento());
        when(jdbc.queryForList(contains("from funcionarios where id = ? and empresa_id = ?"), any(Object[].class)))
                .thenReturn(List.of(Map.of("nome", "Funcionária QA", "documento", "529.982.247-25")));
        byte[] pdf = "%PDF-DUAS-VIAS".getBytes(StandardCharsets.UTF_8);
        when(jasper.gerarRelatorioPdf(eq("recibo_movimento_duas_vias"), any(), anyCollection())).thenReturn(pdf);

        assertArrayEquals(pdf, service.reciboDuasVias(7L, 42L, 99L, true, false));

        @SuppressWarnings("unchecked")
        org.mockito.ArgumentCaptor<Map<String, Object>> parametros = org.mockito.ArgumentCaptor.forClass(Map.class);
        @SuppressWarnings("unchecked")
        org.mockito.ArgumentCaptor<Collection<Map<String, Object>>> vias = org.mockito.ArgumentCaptor.forClass(Collection.class);
        verify(jasper).gerarRelatorioPdf(eq("recibo_movimento_duas_vias"), parametros.capture(), vias.capture());
        assertEquals("Funcionária QA", parametros.getValue().get("FUNCIONARIO_NOME"));
        assertEquals("529.982.247-25", parametros.getValue().get("FUNCIONARIO_DOCUMENTO"));
        assertEquals(List.of(Map.of("VIA", "VIA DO CLIENTE"), Map.of("VIA", "VIA DA EMPRESA")), vias.getValue());
        verify(jdbc).queryForList(contains("from funcionarios where id = ? and empresa_id = ?"), eq(99L), eq(7L));
    }

    @Test
    void reciboDuasViasRecusaFuncionarioDeOutroTenant() {
        prepararEmpresa();
        when(fluxoCaixa.findById(42L, 7L)).thenReturn(movimento());
        when(jdbc.queryForList(contains("from funcionarios where id = ? and empresa_id = ?"), any(Object[].class)))
                .thenReturn(List.of());

        assertThrows(jakarta.persistence.EntityNotFoundException.class,
                () -> service.reciboDuasVias(7L, 42L, 99L, true, false));

        verify(jdbc).queryForList(contains("from funcionarios where id = ? and empresa_id = ?"), eq(99L), eq(7L));
        verifyNoInteractions(jasper);
    }

    private void prepararEmpresa() {
        when(jdbc.queryForList(contains("from empresa where id"), any(Object[].class)))
                .thenReturn(List.of(Map.of("nome", "Oficina QA", "documento", "12345678000199", "telefone", "11999990000")));
        when(jdbc.queryForList(contains("from enderecos_empresa"), any(Object[].class)))
                .thenReturn(List.of(Map.of("endereco", "Rua QA, 10, Centro, São Paulo/SP")));
    }

    private FluxoCaixaResponse movimento() {
        return new FluxoCaixaResponse(42L, 7L, LocalDate.of(2026, 12, 4), "Movimento QA", TipoMovimentacao.ENTRADA,
                new BigDecimal("125.75"), null, 12L, "Conta QA", null, null, 15L, "Plano QA", null, null,
                null, null, null, null, null, null, 17L, "Documento QA", "DOC-42", new BigDecimal("1.25"),
                null, null, null, false, null, 99L, null, null, null, null);
    }

    @ParameterizedTest
    @ValueSource(strings = {"111.111.111-11", "11.222.333/0001-00", "AB12CD34EF56"})
    void rejeitaCpfOuCnpjInvalidoAntesDeConsultarDadosDaEmpresa(String documento) {
        ReciboEmBrancoRequest request = new ReciboEmBrancoRequest(
                null, documento, null, null, null, null, null, null, null, null,
                null, null, null, null, null, null, null);

        assertThrows(IllegalArgumentException.class, () -> service.reciboEmBranco(7L, request));

        verifyNoInteractions(jdbc, jasper);
    }

    @Test
    void reciboEmBrancoMontaPdfComOsCamposEnviadosSemPersistirMovimento() {
        when(jdbc.queryForList(contains("from empresa where id"), any(Object[].class)))
                .thenReturn(List.of(Map.of("nome", "Oficina QA", "documento", "12345678000199", "telefone", "11999990000")));
        when(jdbc.queryForList(contains("from enderecos_empresa"), any(Object[].class)))
                .thenReturn(List.of(Map.of("endereco", "Rua QA, 10, Centro, São Paulo/SP")));
        byte[] pdf = "%PDF-QA".getBytes(StandardCharsets.UTF_8);
        when(jasper.gerarRelatorioPdf(eq("recibo_movimento_em_branco"), any(), anyCollection())).thenReturn(pdf);
        var request = new ReciboEmBrancoRequest(
                "Cliente QA", "529.982.247-25", "Recebedor QA", "04.252.011/0001-10", "REC-42",
                LocalDate.of(2026, 12, 4), new BigDecimal("125.75"), "Desconto", new BigDecimal("1.25"),
                new BigDecimal("124.50"), "OS QA", "Admin QA", "Plano QA", "Receita", "Dinheiro",
                "Conta QA", "Assinatura QA");

        assertArrayEquals(pdf, service.reciboEmBranco(7L, request));

        AtomicReference<Map<String, Object>> parametros = new AtomicReference<>();
        verify(jasper).gerarRelatorioPdf(eq("recibo_movimento_em_branco"), argThat(value -> {
            parametros.set(value);
            return true;
        }), anyCollection());
        Map<String, Object> valores = parametros.get();
        assertEquals("Oficina QA", valores.get("EMPRESA_NOME"));
        assertEquals("Rua QA, 10, Centro, São Paulo/SP", valores.get("EMPRESA_ENDERECO"));
        assertEquals("Cliente QA", valores.get("PAGADOR"));
        assertEquals("529.982.247-25", valores.get("DOCUMENTO_PAGADOR"));
        assertEquals("Recebedor QA", valores.get("RECEBEDOR"));
        assertEquals("04.252.011/0001-10", valores.get("DOCUMENTO_RECEBEDOR"));
        assertEquals("REC-42", valores.get("NUMERO_RECIBO"));
        assertEquals("04/12/2026", valores.get("DATA_PAGAMENTO"));
        assertEquals("125.75", valores.get("VALOR_BRUTO"));
        assertEquals("Desconto", valores.get("AJUSTE_LABEL"));
        assertEquals("1.25", valores.get("AJUSTE_VALOR"));
        assertEquals("124.50", valores.get("TOTAL_RECEBIDO"));
        assertEquals("OS QA", valores.get("REFERENTE"));
        assertEquals("Admin QA", valores.get("IDENTIFICADO_POR"));
        assertEquals("Plano QA", valores.get("PLANO_CONTAS"));
        assertEquals("Receita", valores.get("NATUREZA"));
        assertEquals("Dinheiro", valores.get("TIPO_DOCUMENTO"));
        assertEquals("Conta QA", valores.get("CONTA"));
        assertEquals("Assinatura QA", valores.get("ASSINATURA"));
        verify(jdbc, times(2)).queryForList(anyString(), any(Object[].class));
        verifyNoMoreInteractions(jdbc);
        verifyNoInteractions(fluxoCaixa);
    }
}
