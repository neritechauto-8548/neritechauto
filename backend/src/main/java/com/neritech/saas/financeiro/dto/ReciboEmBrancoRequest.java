package com.neritech.saas.financeiro.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ReciboEmBrancoRequest(
        String pagador, String documentoPagador,
        String recebedor, String documentoRecebedor,
        String numeroRecibo, LocalDate dataPagamento,
        BigDecimal valorBruto, String ajusteLabel, BigDecimal ajusteValor, BigDecimal totalRecebido,
        String referente, String identificadoPor,
        String planoContas, String natureza, String tipoDocumento, String conta,
        String assinatura) {
}
