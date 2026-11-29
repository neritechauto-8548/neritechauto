package com.neritech.saas.empresa.dto;

import com.neritech.saas.empresa.domain.enums.SuporteTecnico;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record PlanoAssinaturaRequest(
        @NotBlank @Size(max = 100) String nome,
        String descricao,
        @NotNull @DecimalMin("0.0") BigDecimal precoMensal,
        BigDecimal precoAnual,
        Integer maxUsuarios,
        Integer maxClientes,
        Integer maxVeiculos,
        Integer maxOsMes,
        Integer maxProdutos,
        Integer maxFornecedores,
        Boolean possuiAppMobile,
        Boolean possuiApi,
        Boolean possuiIntegracaoNfe,
        Boolean possuiBackupAutomatico,
        Integer storageGb,
        SuporteTecnico suporteTecnico,
        Integer periodoTesteDias,
        Boolean ativo,
        @Pattern(regexp = "[A-Za-z0-9_-]{2,50}") String codigo,
        @Pattern(regexp = "[A-Za-z]{3}") String moeda,
        @Pattern(regexp = "price_[A-Za-z0-9]+") String stripePrecoMensalId,
        @Pattern(regexp = "price_[A-Za-z0-9]+") String stripePrecoAnualId,
        @Min(1) @Max(1000) Integer limiteUnidades,
        @Min(1) @Max(3) Integer nivel) {
}
