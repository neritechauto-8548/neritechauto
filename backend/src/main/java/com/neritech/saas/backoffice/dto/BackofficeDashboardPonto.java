package com.neritech.saas.backoffice.dto;

import java.math.BigDecimal;

public record BackofficeDashboardPonto(String competencia, long novosCadastros,
                                       BigDecimal receitaRecebidaBrl) {}
