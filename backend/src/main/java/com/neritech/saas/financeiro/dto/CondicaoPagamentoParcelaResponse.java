package com.neritech.saas.financeiro.dto;

import java.math.BigDecimal;

public record CondicaoPagamentoParcelaResponse(Long id, Integer intervaloDias, BigDecimal percentual, Integer ordem) {}
