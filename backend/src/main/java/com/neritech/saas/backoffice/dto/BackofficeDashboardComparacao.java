package com.neritech.saas.backoffice.dto;

import java.math.BigDecimal;

public record BackofficeDashboardComparacao(long novosCadastrosAtual, long novosCadastrosAnterior,
                                            BigDecimal receitaAtualBrl, BigDecimal receitaAnteriorBrl) {}
