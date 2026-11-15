package com.neritech.saas.financeiro.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record BoletoTituloDisponivelResponse(Long id, String devedor, String descricao, String codigoParcela,
        String numeroDocumento, LocalDate dataEmissao, LocalDate dataVencimento, BigDecimal valor) {}
