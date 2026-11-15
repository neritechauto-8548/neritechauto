package com.neritech.saas.financeiro.dto;

import java.math.BigDecimal;

public record TipoDocumentoParcelaResponse(Long id, Integer numeroParcelas, BigDecimal percentual) {}
