package com.neritech.saas.estoque.dto;

import com.neritech.saas.estoque.domain.enums.StatusItemInventario;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record ItemInventarioRequest(
        @NotNull Long inventarioId,
        @NotNull Long produtoId,
        Long localizacaoId,
        @Size(max = 50) String loteNumero,
        @NotNull @DecimalMin("0.0") @Digits(integer = 8, fraction = 2) BigDecimal quantidadeSistema,
        @DecimalMin("0.0") @Digits(integer = 8, fraction = 2) BigDecimal quantidadeContada,
        @DecimalMin("0.0") @Digits(integer = 6, fraction = 4) BigDecimal valorUnitario,
        StatusItemInventario status,
        @Size(max = 5000) String motivoDiferenca,
        @Size(max = 5000) String observacoes,
        Long usuarioContagem,
        Long usuarioConferencia,
        @Size(max = 500) String fotoComprovanteUrl) {
}
