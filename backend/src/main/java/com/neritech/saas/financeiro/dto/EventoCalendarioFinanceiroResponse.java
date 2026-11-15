package com.neritech.saas.financeiro.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record EventoCalendarioFinanceiroResponse(Long id, String tipo, String descricao, String favorecido,
        LocalDate vencimento, String status, BigDecimal valor) {}
