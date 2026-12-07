package com.neritech.saas.portalCliente.orcamento;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public record PortalDecisaoOrcamentoRequest(
        @Positive int numeroRevisao,
        @NotEmpty @Size(max = 200) List<@Valid Item> itens) {
    public record Item(
            @NotNull @Positive Long itemId,
            @NotBlank @Pattern(regexp = "APROVAR|RECUSAR") String decisao,
            @Size(max = 1000) String motivoRecusa) {
    }
}
