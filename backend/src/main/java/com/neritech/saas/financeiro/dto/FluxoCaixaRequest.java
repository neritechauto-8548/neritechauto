package com.neritech.saas.financeiro.dto;


import com.neritech.saas.financeiro.domain.enums.TipoMovimentacao;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public record FluxoCaixaRequest(
        @NotNull(message = "Data de movimento Ã© obrigatÃ³ria") LocalDate dataMovimento,

        @NotBlank(message = "DescriÃ§Ã£o Ã© obrigatÃ³ria") @Size(max = 500, message = "A descriÃ§Ã£o deve ter no mÃ¡ximo 500 caracteres") String descricao,

        @NotNull(message = "Tipo de movimentaÃ§Ã£o Ã© obrigatÃ³rio") TipoMovimentacao tipoMovimentacao,

        @NotNull(message = "Valor Ã© obrigatÃ³rio") @DecimalMin(value = "0.01", message = "O valor deve ser maior que zero") @Digits(integer = 10, fraction = 2, message = "O valor deve ter no mÃ¡ximo 10 dÃ­gitos inteiros e 2 decimais") BigDecimal valor,

        @Digits(integer = 10, fraction = 2, message = "O saldo deve ter no mÃ¡ximo 10 dÃ­gitos inteiros e 2 decimais")
        BigDecimal saldoAcumulado,
        Long contaBancariaId,
        Long centroCustoId,
        Long planoContasId,
        Long pagamentoId,
        Long recebimentoId, // Assuming ContasReceber ID
        @Size(max = 2000, message = "As observaÃ§Ãµes devem ter no mÃ¡ximo 2000 caracteres") String observacoes,
        Long tipoDocumentoId,
        @Size(max = 50, message = "O tipo de documento deve ter no mÃ¡ximo 50 caracteres") String documentoTipo,
        @Size(max = 50, message = "O nÃºmero do documento deve ter no mÃ¡ximo 50 caracteres") String documentoNumero,
        @DecimalMin(value = "0.00", message = "A tarifa nÃ£o pode ser negativa") @Digits(integer = 10, fraction = 2, message = "A tarifa deve ter no mÃ¡ximo 10 dÃ­gitos inteiros e 2 decimais") BigDecimal tarifa,
        Long contaDestinoId,
        Long funcionarioId,
        Long clienteId,
        Long fornecedorId,
        LocalDate dataConciliacao) {
}
