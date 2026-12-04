package com.neritech.saas.financeiro.dto;

import com.neritech.saas.financeiro.domain.enums.StatusTitulo;
import com.neritech.saas.financeiro.domain.enums.TipoTitulo;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.DecimalMin;
import java.math.BigDecimal;
import java.time.LocalDate;

public record ContasReceberRequest(
        @NotBlank(message = "DescriÃ§Ã£o Ã© obrigatÃ³ria") String descricao,

        Long clienteId,

        Long faturaId,

        @NotNull(message = "Data de emissÃ£o Ã© obrigatÃ³ria") LocalDate dataEmissao,

        @NotNull(message = "Data de vencimento Ã© obrigatÃ³ria") LocalDate dataVencimento,

        LocalDate dataRecebimento,

        @NotNull(message = "Valor original Ã© obrigatÃ³rio")
        @DecimalMin(value = "0.01", message = "O valor original deve ser maior que zero") BigDecimal valorOriginal,

        BigDecimal valorRecebido,
        BigDecimal valorJuros,
        BigDecimal valorMulta,
        BigDecimal valorDesconto,
        BigDecimal saldoDevedor,

        StatusTitulo status,
        TipoTitulo tipoTitulo,
        Long formaPagamentoId,
        Long contaBancariaId,
        Long centroCustoId,
        Long planoContasId,
        String numeroTitulo,
        String observacoes,
        String tipoFavorecido,
        Long seguradoraId,
        String numeroDocumento,
        BigDecimal valorAcrescimoDesconto,
        BigDecimal valorTarifa,
        Long etiquetaId,
        Long tipoDocumentoId,
        LocalDate dataVencimentoNovaParcela) {

    public ContasReceberRequest(String descricao, Long clienteId, Long faturaId, LocalDate dataEmissao,
            LocalDate dataVencimento, LocalDate dataRecebimento, BigDecimal valorOriginal, BigDecimal valorRecebido,
            BigDecimal valorJuros, BigDecimal valorMulta, BigDecimal valorDesconto, BigDecimal saldoDevedor,
            StatusTitulo status, TipoTitulo tipoTitulo, Long formaPagamentoId, Long contaBancariaId,
            Long centroCustoId, Long planoContasId, String numeroTitulo, String observacoes) {
        this(descricao, clienteId, faturaId, dataEmissao, dataVencimento, dataRecebimento, valorOriginal,
                valorRecebido, valorJuros, valorMulta, valorDesconto, saldoDevedor, status, tipoTitulo,
                formaPagamentoId, contaBancariaId, centroCustoId, planoContasId, numeroTitulo, observacoes,
                "CLIENTE", null, null, BigDecimal.ZERO, BigDecimal.ZERO, null, null, null);
    }
}
