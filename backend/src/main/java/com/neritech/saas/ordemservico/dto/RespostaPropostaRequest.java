package com.neritech.saas.ordemservico.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record RespostaPropostaRequest(@NotBlank @Size(max = 255) String nome,
        @NotBlank @Size(max = 20) String documento,
        @NotEmpty List<@Valid ItemResposta> itens) {
    public record ItemResposta(@NotNull Long itemId, boolean aprovado, @Size(max = 1000) String motivo) {}
}
