package com.neritech.saas.financeiro.dto;

import java.util.List;

public record TipoDocumentoFinanceiroResponse(
        Long id, Long empresaId, String sigla, String descricao, boolean geraFinanceiro,
        String credenciamento, Long condicaoPagamentoFiscalId, String condicaoPagamentoFiscalNome,
        boolean documentoFiscal, boolean liquidarAVista, boolean aplicarTaxaFixa,
        boolean incluirContaBancaria, boolean incluirPlanoContas, boolean bloquearExclusaoCompra,
        boolean ativo, List<TipoDocumentoParcelaResponse> parcelas) {}
