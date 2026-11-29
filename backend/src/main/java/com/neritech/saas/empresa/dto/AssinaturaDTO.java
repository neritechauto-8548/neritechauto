package com.neritech.saas.empresa.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AssinaturaDTO {
    private Long assinaturaId;
    private Long planoId;
    private String codigoPlano;
    private String plano;
    private String status;
    private String precoFormatado;
    private java.math.BigDecimal valorMensal;
    private java.math.BigDecimal valorAnual;
    private String moeda;
    private String periodicidade;
    private String proximaCobranca;
    private boolean trial;
    private String inicioTrial;
    private String fimTrial;
    private long diasRestantesTrial;
    private String dataCancelamento;
    private boolean cancelamentoAgendado;
    private boolean portalDisponivel;
}
