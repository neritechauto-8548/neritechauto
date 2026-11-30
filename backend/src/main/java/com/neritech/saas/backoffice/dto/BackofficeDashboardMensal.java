package com.neritech.saas.backoffice.dto;

import java.math.BigDecimal;

public record BackofficeDashboardMensal(String competencia, long novosCadastros,
                                        BigDecimal receitaRecebidaBrl) {}
