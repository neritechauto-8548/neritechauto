package com.neritech.saas.financeiro.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record LancamentoMigradoRequest(@NotBlank String tipo, @NotEmpty List<@Valid Item> itens) {
    public record Item(@NotBlank String codigoOrigem, String empresaOrigem, @NotBlank String descricao,
            String numeroDocumento, String favorecido, String tipoDocumento, LocalDate dataEmissao,
            LocalDate dataVencimento, LocalDate dataPagamento, String situacao, BigDecimal valor) {}
}
