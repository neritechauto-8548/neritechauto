package com.neritech.saas.empresa.service;

import com.stripe.model.Invoice;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class StripeAssinaturaValorFaturaTest {
    @Test
    void usaValorPagoParaFaturaConfirmada() {
        Invoice invoice = new Invoice();
        invoice.setStatus("paid");
        invoice.setAmountPaid(19_990L);
        invoice.setAmountDue(0L);

        assertThat(StripeAssinaturaService.valorEmCentavosDaFatura(invoice, false)).isEqualTo(19_990L);
    }

    @Test
    void usaValorDevidoParaFaturaEmAbertoOuFalhaDePagamento() {
        Invoice aberta = new Invoice();
        aberta.setStatus("open");
        aberta.setAmountPaid(0L);
        aberta.setAmountDue(19_990L);
        Invoice pagamentoRecusado = new Invoice();
        pagamentoRecusado.setStatus("open");
        pagamentoRecusado.setAmountPaid(0L);
        pagamentoRecusado.setAmountDue(19_990L);

        assertThat(StripeAssinaturaService.valorEmCentavosDaFatura(aberta, false)).isEqualTo(19_990L);
        assertThat(StripeAssinaturaService.valorEmCentavosDaFatura(pagamentoRecusado, true)).isEqualTo(19_990L);
    }
}
