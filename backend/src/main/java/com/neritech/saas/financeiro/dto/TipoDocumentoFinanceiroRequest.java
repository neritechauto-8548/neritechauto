package com.neritech.saas.financeiro.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TipoDocumentoFinanceiroRequest(
        @NotBlank @Size(max = 20) String sigla,
        @NotBlank @Size(max = 160) String descricao,
        boolean geraFinanceiro,
        @Size(max = 120) String credenciamento,
        Long condicaoPagamentoFiscalId,
        boolean documentoFiscal,
        boolean liquidarAVista,
        boolean aplicarTaxaFixa,
        boolean incluirContaBancaria,
        boolean incluirPlanoContas,
        boolean bloquearExclusaoCompra,
        Boolean ativo) {}
