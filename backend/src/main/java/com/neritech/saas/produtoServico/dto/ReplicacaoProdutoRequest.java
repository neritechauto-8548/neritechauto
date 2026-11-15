package com.neritech.saas.produtoServico.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ReplicacaoProdutoRequest(
        @NotBlank @Size(max = 255) String nome,
        @NotBlank @Size(max = 100) String marca,
        @Size(max = 50) String codigoFabricante,
        @NotBlank @Size(max = 50) String codigoBarras) { }
