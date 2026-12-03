package com.neritech.saas.estoque.dto;

import com.neritech.saas.estoque.domain.enums.StatusInventario;
import com.neritech.saas.estoque.domain.enums.TipoInventario;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record InventarioRequest(
        @NotNull Long empresaId,
        @NotBlank @Size(max = 30) String codigo,
        @NotBlank @Size(max = 255) String descricao,
        TipoInventario tipoInventario,
        @NotNull LocalDate dataInicio,
        LocalDate dataFim,
        StatusInventario status,
        String localizacoesIncluidas,
        String categoriasIncluidas,
        String produtosIncluidos,
        String usuariosResponsaveis,
        @Size(max = 5000) String observacoes) {
}
