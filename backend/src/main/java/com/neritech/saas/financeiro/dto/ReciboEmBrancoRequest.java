package com.neritech.saas.financeiro.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Size;

public record ReciboEmBrancoRequest(
        @Size(max = 160) String pagador, @Size(max = 18) String documentoPagador,
        @Size(max = 160) String recebedor, @Size(max = 18) String documentoRecebedor,
        @Size(max = 40) String numeroRecibo, LocalDate dataPagamento,
        @Digits(integer = 10, fraction = 2) BigDecimal valorBruto,
        @Size(max = 50) String ajusteLabel, @Digits(integer = 10, fraction = 2) BigDecimal ajusteValor,
        @Digits(integer = 10, fraction = 2) BigDecimal totalRecebido,
        @Size(max = 255) String referente, @Size(max = 160) String identificadoPor,
        @Size(max = 160) String planoContas, @Size(max = 100) String natureza,
        @Size(max = 100) String tipoDocumento, @Size(max = 160) String conta,
        @Size(max = 160) String assinatura) {
}
