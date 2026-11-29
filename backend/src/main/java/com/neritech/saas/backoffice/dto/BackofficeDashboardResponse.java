package com.neritech.saas.backoffice.dto;

public record BackofficeDashboardResponse(
        long totalOficinas,
        long oficinasHabilitadas,
        long novosCadastrosHoje,
        long novosCadastrosNoMes,
        boolean metricasComerciaisDisponiveis
) {}
