package com.neritech.saas.backoffice.dto;

import java.math.BigDecimal;
import java.util.List;

public record BackofficeDashboardResponse(
        long totalOficinas,
        long oficinasOperacionalmenteAtivas,
        long oficinasComAcessoLiberado,
        long oficinasEmAvaliacao,
        long oficinasPagantes,
        long oficinasInadimplentes,
        long oficinasSuspensas,
        long oficinasCanceladas,
        long novosCadastrosHoje,
        long novosCadastrosNoMes,
        long assinaturasProximasVencimento,
        BigDecimal mrrBrl,
        BigDecimal arrBrl,
        BigDecimal receitaRecebidaBrl,
        BigDecimal ticketMedioBrl,
        boolean metricasComerciaisDisponiveis,
        String agrupamento,
        BackofficeDashboardComparacao comparacao,
        List<BackofficeDashboardPonto> serieTemporal
) {}
