package com.neritech.saas.veiculo.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record DadosManuaisVeiculo(
        @NotBlank @Size(max = 100) String marca,
        @NotBlank @Size(max = 120) String modelo,
        @Size(max = 120) String versaoModelo,
        @Min(1886) Integer anoFabricacao,
        @Min(1886) Integer anoModelo
) {}
