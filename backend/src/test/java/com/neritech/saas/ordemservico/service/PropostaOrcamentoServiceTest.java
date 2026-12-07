package com.neritech.saas.ordemservico.service;

import com.neritech.saas.ordemservico.domain.ItemPropostaOrcamento;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;

class PropostaOrcamentoServiceTest {
    @Test
    void instanteDeExpiracaoJaNaoEValido() {
        LocalDateTime limite = LocalDateTime.of(2026, 12, 7, 12, 0, 0);

        assertThat(PropostaOrcamentoService.expiradoNoInstante(limite, limite)).isTrue();
        assertThat(PropostaOrcamentoService.expiradoNoInstante(limite, limite.minusNanos(1))).isFalse();
        assertThat(PropostaOrcamentoService.expiradoNoInstante(limite, limite.plusNanos(1))).isTrue();
        assertThat(PropostaOrcamentoService.expiradoNoInstante(null, limite)).isTrue();
    }

    @Test
    void arredondaLinhaSomaDescontosSemComporELimitaDescontoAoBruto() {
        ItemPropostaOrcamento fracionado = item("3", "1.2354", "10.00", "0.03");
        PropostaOrcamentoService.recalcularItem(fracionado);
        assertThat(fracionado.getValorFinal()).isEqualByComparingTo("3.31");
        assertThat(fracionado.getDescontoValor()).isEqualByComparingTo("0.40");
        assertThat(fracionado.getValorFinal().scale()).isEqualTo(2);

        ItemPropostaOrcamento descontoAditivo = item("1", "100.00", "10.00", "15.00");
        PropostaOrcamentoService.recalcularItem(descontoAditivo);
        assertThat(descontoAditivo.getDescontoValor()).isEqualByComparingTo("25.00");
        assertThat(descontoAditivo.getValorFinal()).isEqualByComparingTo("75.00");

        ItemPropostaOrcamento descontoAcimaDoBruto = item("1", "20.00", "10.00", "100.00");
        PropostaOrcamentoService.recalcularItem(descontoAcimaDoBruto);
        assertThat(descontoAcimaDoBruto.getDescontoValor()).isEqualByComparingTo("20.00");
        assertThat(descontoAcimaDoBruto.getValorFinal()).isEqualByComparingTo("0.00");
    }

    private ItemPropostaOrcamento item(String quantidade, String valorUnitario,
                                        String descontoPercentual, String descontoValor) {
        ItemPropostaOrcamento item = new ItemPropostaOrcamento();
        item.setQuantidade(new BigDecimal(quantidade));
        item.setValorUnitario(new BigDecimal(valorUnitario));
        item.setDescontoPercentual(new BigDecimal(descontoPercentual));
        item.setDescontoValor(new BigDecimal(descontoValor));
        return item;
    }
}
